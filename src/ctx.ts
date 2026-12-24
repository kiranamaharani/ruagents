import { createContext, useContext } from 'react';
import type { Store } from './lib/store';

export type Tab = 'home' | 'tasks' | 'cal' | 'stats' | 'money';
export type SheetState =
  | { kind: 'detail'; id: string }
  | { kind: 'new'; date?: string }
  | { kind: 'remind'; taskId?: string }
  | { kind: 'inbox' }
  | { kind: 'brands' }
  | { kind: 'brandForm'; id?: string }
  | { kind: 'profile' }
  | { kind: 'ai'; text?: string }
  | { kind: 'ideas' }
  | { kind: 'trash' }
  | { kind: 'report'; brandId?: string; month?: string }
  | { kind: 'earn'; id: string }
  | { kind: 'earnForm'; id?: string }
  | { kind: 'income'; id?: string }
  | { kind: 'rate' }
  | null;

export interface AppCtx extends Store {
  tab: Tab;
  setTab: (t: Tab) => void;
  sheet: SheetState;
  open: (s: SheetState) => void;
  close: () => void;
  toast: (msg: string, undo?: () => unknown) => void;
  isOwner: boolean;
}

export const Ctx = createContext<AppCtx | null>(null);
export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('no ctx');
  return c;
}
