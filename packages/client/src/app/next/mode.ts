import { createSignal } from 'solid-js';

// The layout spike's switches. `?layout=next` turns the new shell on for the
// tab and `?layout=old` off; it sticks across navigation in sessionStorage,
// like the test data. The variants are the choices still open:
// `?sidebar=tree|rail` and `?panel=side|tabs`. `?mac=1` draws the Mac's
// window buttons, so the top row can be judged in a browser.

type Mode = {
  next: boolean;
  sidebar: 'tree' | 'rail';
  panel: 'side' | 'tabs';
  mac: boolean;
};

const KEY = 'bica.layoutSpike';

function read(): Mode {
  const saved: Partial<Mode> = JSON.parse(
    sessionStorage.getItem(KEY) ?? '{}',
  ) as Partial<Mode>;
  const q = new URLSearchParams(location.search);
  const mode: Mode = {
    next: saved.next ?? false,
    sidebar: saved.sidebar ?? 'tree',
    panel: saved.panel ?? 'side',
    mac: saved.mac ?? false,
  };
  const layout = q.get('layout');
  if (layout) mode.next = layout === 'next';
  const sidebar = q.get('sidebar');
  if (sidebar === 'tree' || sidebar === 'rail') mode.sidebar = sidebar;
  const panel = q.get('layoutPanel');
  if (panel === 'side' || panel === 'tabs') mode.panel = panel;
  const mac = q.get('mac');
  if (mac) mode.mac = mac === '1';
  return mode;
}

const [mode, setModeSignal] = createSignal<Mode>(read(), {
  name: 'layoutSpike',
});

function apply(m: Mode) {
  sessionStorage.setItem(KEY, JSON.stringify(m));
  if (m.next) document.documentElement.dataset.layout = 'next';
  else delete document.documentElement.dataset.layout;
}
apply(mode());

export function setMode(change: Partial<Mode>) {
  const m = { ...mode(), ...change };
  apply(m);
  setModeSignal(m);
}

export function isNext() {
  return mode().next;
}
export function sidebarShape() {
  return mode().sidebar;
}
export function panelMode() {
  return mode().panel;
}
export function macChrome() {
  return mode().mac;
}

// Inline panel mode: what the centre shows beside the session, picked in
// its header. Chat alone, or the changes or files column next to it.
export type CentreView = 'chat' | 'git' | 'files';
export const [centreView, setCentreView] = createSignal<CentreView>('chat', {
  name: 'centreView',
});
