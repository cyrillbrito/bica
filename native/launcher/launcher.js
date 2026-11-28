// This bridge exists only in the bundled picker; server pages get no capabilities.
const invoke = window.__TAURI_INTERNALS__.invoke;
const status = document.querySelector('#status');
const form = document.querySelector('form');
const input = document.querySelector('#server');

async function connect(server) {
  status.textContent = 'Connecting…';
  try {
    await invoke('connect', { server });
    input.value = server;
    localStorage.setItem('bica.server', server);
    status.textContent =
      'Connected. Close the Bica window to choose another server.';
  } catch (error) {
    status.textContent = String(error);
  }
}

if (await invoke('is_desktop')) {
  status.textContent = 'Starting Bica…';
  try {
    await connect(await invoke('start_local'));
  } catch (error) {
    status.textContent = String(error);
  }
} else {
  form.hidden = false;
  input.value = localStorage.getItem('bica.server') || '';
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void connect(input.value);
  });
  if (input.value) void connect(input.value);
}
