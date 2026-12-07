// This bridge exists only in the bundled picker; server pages get no capabilities.
const invoke = window.__TAURI_INTERNALS__.invoke;
function $(selector) {
  return document.querySelector(selector);
}
const list = $('#servers');
const status = $('#status');
const always = $('#always');
const connectButton = $('#connect');
const modes = $('#modes');

function failed(error) {
  $('main').hidden = false;
  status.textContent = String(error?.reason ?? error?.error ?? error);
}
addEventListener('error', failed);
addEventListener('unhandledrejection', failed);

const desktop = await invoke('is_desktop');
const params = new URLSearchParams(location.search);
// A new window or Switch Server means the user wants to choose.
const choosing = params.has('switch') || params.has('new');

/** Saved servers: `{ url, starred, used }`, most recently used first. */
let servers = JSON.parse(localStorage.getItem('bica.servers') || '[]');
// The phone used to keep one address.
const legacy = localStorage.getItem('bica.server');
if (legacy) {
  servers.push({ url: origin(legacy), starred: false, used: Date.now() });
  localStorage.removeItem('bica.server');
  save();
}
let local = desktop ? await invoke('local_server') : undefined;
const reachable = new Map();
let selected =
  localStorage.getItem('bica.autoConnect') ||
  [...servers].sort((a, b) => b.used - a.used)[0]?.url ||
  local?.url;
let busy = false;

function save() {
  localStorage.setItem('bica.servers', JSON.stringify(servers));
}

/** `machine.tailnet.ts.net` and `localhost:3142` work as typed. */
function origin(address) {
  let text = address.trim();
  if (!/^[a-z]+:\/\//i.test(text)) {
    const loopback = /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(text);
    text = `${loopback ? 'http' : 'https'}://${text}`;
  }
  return `${new URL(text).origin}/`;
}

function short(url) {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

const RUNS = {
  app: 'Stops when you quit Bica',
  background: 'Keeps running when you quit Bica',
  other: 'Started outside the app',
};

/** This Mac first, then starred servers, then the five most recent. */
function rows() {
  const rest = servers.filter((s) => s.url !== local?.url);
  const starred = rest.filter((s) => s.starred);
  const recent = rest
    .filter((s) => !s.starred)
    .sort((a, b) => b.used - a.used)
    .slice(0, 5);
  return [
    ...(local ? [{ url: local.url, local: true }] : []),
    ...starred,
    ...recent,
  ];
}

function button(text, label, onClick) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'icon';
  el.textContent = text;
  el.title = label;
  el.ariaLabel = label;
  el.addEventListener('click', onClick);
  return el;
}

function render() {
  const items = rows();
  if (!items.some((s) => s.url === selected)) selected = items[0]?.url;
  list.replaceChildren(
    ...items.map((server) => {
      const li = document.createElement('li');
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'server';
      radio.checked = server.url === selected;
      radio.addEventListener('change', () => {
        selected = server.url;
        render();
      });
      const dot = document.createElement('span');
      dot.className = 'dot';
      const up = reachable.get(server.url);
      dot.dataset.up = up === undefined ? '' : String(up);
      dot.title = up === undefined ? 'Checking' : up ? 'Answers' : 'No answer';
      const text = document.createElement('span');
      text.className = 'text';
      const name = document.createElement('span');
      name.textContent = server.local ? 'This Mac' : short(server.url);
      text.append(name);
      if (server.local) {
        const note = document.createElement('small');
        note.textContent = `${short(server.url)} · ${
          RUNS[local.runs] ?? 'Not running'
        }`;
        text.append(note);
      }
      label.append(radio, dot, text);
      li.append(label);
      if (server.local) {
        if (local.runs === 'app' || local.runs === 'background') {
          li.append(button('Stop', 'Stop the server on this Mac', stopLocal));
        }
      } else {
        li.append(
          button(
            server.starred ? '★' : '☆',
            server.starred ? 'Unstar' : 'Star',
            () => {
              server.starred = !server.starred;
              save();
              render();
            },
          ),
          button('×', 'Remove', () => {
            servers = servers.filter((s) => s !== server);
            if (localStorage.getItem('bica.autoConnect') === server.url) {
              localStorage.removeItem('bica.autoConnect');
            }
            save();
            render();
          }),
        );
      }
      return li;
    }),
  );
  const startsLocal =
    local &&
    selected === local.url &&
    !local.runs &&
    reachable.get(selected) !== true;
  modes.hidden = !startsLocal;
  connectButton.textContent = startsLocal ? 'Start and connect' : 'Connect';
  connectButton.disabled = busy || !selected;
  always.checked =
    !!selected && localStorage.getItem('bica.autoConnect') === selected;
}

async function refresh() {
  if (local) local = await invoke('local_server').catch(() => local);
  await Promise.all(
    rows().map(async ({ url }) => {
      reachable.set(
        url,
        await invoke('probe', { server: url }).catch(() => false),
      );
    }),
  );
  render();
}

async function stopLocal() {
  status.textContent = 'Stopping the server on this Mac…';
  try {
    await invoke('stop_local');
    status.textContent = '';
  } catch (error) {
    status.textContent = String(error);
  }
  await refresh();
}

async function connect(url) {
  busy = true;
  render();
  try {
    if (
      local &&
      url === local.url &&
      !(await invoke('probe', { server: url }))
    ) {
      const mode =
        document.querySelector('input[name=mode]:checked')?.value ??
        localStorage.getItem('bica.localMode') ??
        'app';
      status.textContent = 'Starting Bica on this Mac…';
      await invoke('start_local', { mode });
      localStorage.setItem('bica.localMode', mode);
    } else {
      status.textContent = `Connecting to ${short(url)}…`;
      if (!(await invoke('probe', { server: url }))) {
        throw new Error(`Bica doesn't answer at ${short(url)}.`);
      }
    }
    const saved = servers.find((s) => s.url === url);
    if (saved) saved.used = Date.now();
    else servers.push({ url, starred: false, used: Date.now() });
    save();
    await invoke('connect', { server: url });
    status.textContent = '';
  } catch (error) {
    status.textContent = String(error).replace(/^Error: /, '');
  } finally {
    busy = false;
    await refresh();
  }
}

$('#add').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = $('#address');
  let url;
  try {
    url = origin(input.value);
    // Checks the address against the hosts the app accepts.
    reachable.set(url, await invoke('probe', { server: url }));
  } catch (error) {
    status.textContent = String(error).replace(/^Error: /, '');
    return;
  }
  if (!servers.some((s) => s.url === url) && url !== local?.url) {
    servers.push({ url, starred: false, used: Date.now() });
    save();
  }
  input.value = '';
  status.textContent = '';
  selected = url;
  render();
});

always.addEventListener('change', () => {
  if (always.checked) localStorage.setItem('bica.autoConnect', selected);
  else localStorage.removeItem('bica.autoConnect');
});

connectButton.addEventListener('click', () => void connect(selected));
list.addEventListener('dblclick', (event) => {
  if (event.target.closest('label')) void connect(selected);
});

const mode = localStorage.getItem('bica.localMode');
if (mode)
  document.querySelector(`input[name=mode][value=${mode}]`).checked = true;
document.querySelector('main').hidden = false;
render();

const auto = localStorage.getItem('bica.autoConnect');
if (auto && !choosing) {
  // A failed connection leaves the picker up, with the reason.
  await connect(auto);
} else {
  await refresh();
}
setInterval(() => {
  if (!busy && document.visibilityState === 'visible') void refresh();
}, 5000);
