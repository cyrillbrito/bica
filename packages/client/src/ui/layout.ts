import { createSignal } from 'solid-js';

import { stored } from './stored';

/**
 * The Mac app's server windows, known by the `BicaMac/<version>` token its
 * web view adds to the user agent, so the page needs no native access to
 * know (docs/native.md). Their title bar is hidden, so the page draws room
 * for the window buttons. In dev, `?shell=mac` shows that look in a browser
 * for the tab's life.
 */
function macShell() {
  if (navigator.userAgent.includes('BicaMac/')) return true;
  if (!import.meta.env.DEV) return false;
  const asked = new URLSearchParams(location.search).get('shell');
  if (asked) sessionStorage.setItem('shell', asked);
  return sessionStorage.getItem('shell') === 'mac';
}
export const inMacApp = macShell();
if (inMacApp) document.documentElement.dataset.shell = 'mac';

// Whether Back and Forward have somewhere to go. Browsers without the
// Navigation API leave both on.
type Nav = EventTarget & { canGoBack: boolean; canGoForward: boolean };
const nav = (globalThis as { navigation?: Nav }).navigation;
const [steps, setSteps] = createSignal(
  { back: nav?.canGoBack ?? true, forward: nav?.canGoForward ?? true },
  { name: 'historySteps' },
);
// The router navigates inside its own scope, where a write isn't allowed.
nav?.addEventListener('currententrychange', () =>
  queueMicrotask(() =>
    setSteps({ back: nav.canGoBack, forward: nav.canGoForward }),
  ),
);
export function canGoBack() {
  return steps().back;
}
export function canGoForward() {
  return steps().forward;
}

// Wide screens: panels are columns the user can hide.
export const [sidebarHidden, setSidebarHidden] = createSignal(false);
export const [sidePanelHidden, setSidePanelHidden] = createSignal(false);
// The open session has no files and changes panel.
export const [noPanels, setNoPanels] = createSignal(false);

// Column widths in px, dragged by the user. The signals hold what the user
// asked for; the exported `sidebarW` / `sidePanelW` are what is rendered, always
// within the column's bounds and what fits the window.
export const sidebarWidth = { min: 220, initial: 272, max: 420 };
export const sidePanelWidth = { min: 280, initial: 360, max: 720 };
// Both widths are kept per device, as in Linear.
const [sidebarWanted, setSidebarW] = stored(
  'sidebarWidth',
  sidebarWidth.initial,
);
const [sidePanelWanted, setSidePanelW] = stored(
  'sidePanelWidth',
  sidePanelWidth.initial,
);
export { setSidebarW, setSidePanelW };

// Space the centre column keeps no matter how wide the side columns get.
const MIN_MAIN = 400;
// Keep in sync with the md/xl breakpoints used in App.tsx.
const MD = 768;
const XL = 1280;

// Window width, so columns can't outgrow it.
function width() {
  return document.documentElement.clientWidth;
}
const [viewport, setViewport] = createSignal(width(), { name: 'viewport' });
addEventListener('resize', () => setViewport(width()));

function within(w: number, min: number, max: number) {
  return Math.round(Math.min(max, Math.max(min, w)));
}

function sidebarTakes() {
  return viewport() >= MD && !sidebarHidden();
}
function sidePanelTakes() {
  return viewport() >= XL && !sidePanelHidden();
}

// Neither column pushes the other while being dragged: each is capped by what
// the other currently occupies. When the window shrinks, the side panel gives
// way first (it budgets against the sidebar's request), then the sidebar
// (against the side panel's rendered width), so they never overflow together.
function sidebarRequest() {
  return within(sidebarWanted(), sidebarWidth.min, sidebarWidth.max);
}
function roomFor(col: { min: number; max: number }, other: number) {
  return Math.max(col.min, Math.min(col.max, viewport() - MIN_MAIN - other));
}

export function sidePanelMax() {
  return roomFor(sidePanelWidth, sidebarTakes() ? sidebarRequest() : 0);
}
export function sidePanelW() {
  return within(sidePanelWanted(), sidePanelWidth.min, sidePanelMax());
}

export function sidebarMax() {
  return roomFor(sidebarWidth, sidePanelTakes() ? sidePanelW() : 0);
}
export function sidebarW() {
  return within(sidebarWanted(), sidebarWidth.min, sidebarMax());
}

// Narrow screens: panels are overlays, at most one open.
export type Drawer = 'sidebar' | 'side-panel' | null;
export const [drawer, setDrawer] = createSignal<Drawer>(null);

/**
 * A touch screen: an on-screen keyboard would cover what a focused field
 * opens, and Enter is its only newline. Matches the `touch:` variant.
 */
export function isTouch() {
  return (
    typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  );
}

function sidebarIsColumn() {
  return matchMedia('(min-width: 48rem)').matches;
}
function sidePanelIsColumn() {
  return matchMedia('(min-width: 80rem)').matches;
}

// True for a moment while a column opens or closes, so the width animates
// then and not while dragging the edge or resizing the window.
export const [sliding, setSliding] = createSignal(false);
let slideTimer: ReturnType<typeof setTimeout> | undefined;
function slide() {
  setSliding(true);
  clearTimeout(slideTimer);
  slideTimer = setTimeout(() => setSliding(false), 250);
}

export function toggleSidebar() {
  if (sidebarIsColumn()) {
    slide();
    setSidebarHidden((h) => !h);
  } else setDrawer((d) => (d === 'sidebar' ? null : 'sidebar'));
}

export function toggleSidePanel() {
  if (sidePanelIsColumn()) {
    slide();
    setSidePanelHidden((h) => !h);
  } else setDrawer((d) => (d === 'side-panel' ? null : 'side-panel'));
}

export function closeDrawer() {
  return setDrawer(null);
}
