import type { TerminalInfo, WorkspaceRef } from '@bica/shared/protocol';
import { request, useTopic } from '../socket/socket';

const NONE: TerminalInfo[] = [];

export function useTerminals() {
  const list = useTopic('terminals', () => ({}));
  // `?.`: a copy cached before the list said whether Rex runs was an array.
  return () => list()?.terminals ?? NONE;
}

/** False once the server says Rex, which runs terminals, isn't reachable. */
export function useRex() {
  const list = useTopic('terminals', () => ({}));
  return () => list()?.rex !== false;
}

export function useTerminalOutput(id: () => string) {
  return useTopic('terminal', () => ({ id: id() }));
}

export function createTerminal(ref: WorkspaceRef, command?: string) {
  return request('terminal.create', { ...ref, command });
}

export function terminalInput(id: string, data: string) {
  return request('terminal.input', { id, data });
}

export function resizeTerminal(id: string, cols: number, rows: number) {
  return request('terminal.resize', { id, cols, rows });
}

/** A fresh shell in a new terminal in its place: the new one's id. */
export function restartTerminal(id: string) {
  return request('terminal.restart', { id });
}

export function removeTerminal(id: string) {
  return request('terminal.remove', { id });
}

/** Takes it from its session: archiving that session leaves it open. */
export function detachTerminal(id: string) {
  return request('terminal.detach', { id });
}
