import { useSyncExternalStore } from "react";

// The address Lace granted in this page session, shared so the sidebar and every panel agree.
// ponytail: module state, not a context; one wallet per tab is all the demo needs.
let connected: string | null = null;
const listeners = new Set<() => void>();

export function setConnectedAddress(address: string | null): void {
  if (address === connected) return;
  connected = address;
  for (const notify of listeners) notify();
}

export function clearConnectedAddress(): void {
  setConnectedAddress(null);
}

export function getConnectedAddress(): string | null {
  return connected;
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function useConnectedAddress(): string | null {
  return useSyncExternalStore(subscribe, getConnectedAddress, () => null);
}
