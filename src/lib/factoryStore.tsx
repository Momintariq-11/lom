import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { SyncRecord } from '../../server/sharedRecords';
import { useI18n } from '../i18n';
import { ApiError, apiRequest } from './serverConnection';
import {
  cancelPurchaseDocument,
  cancelSaleDocument,
  closeBusinessDay,
  createEmptyFactoryState,
  issueToDyeing,
  purchaseClothOrYarn,
  receiveFromDyeing,
  recordCuttingAndStitching,
  recordPackaging,
  recordPaymentOrExpense,
  recordPressing,
  recordSale,
  type FactoryState,
} from './factoryEngine';
import { applyRecords, changedRecords } from './factorySync';

// shortcut: polling, about 450 requests an hour per open screen; move to WebSockets if 10 seconds is ever too slow
const PULL_EVERY_MS = 8000;

interface FactoryStoreValue {
  state: FactoryState;
  /** False until the shared data has loaded from the server. */
  ready: boolean;
  /** Why the last load failed, if it did. */
  loadError: string | null;
  /**
   * Applies a change and saves it. Resolves once the server has it; rejects if it was not saved.
   * `fn` runs again on fresh data if another device saved first.
   */
  mutate: (fn: (draft: FactoryState) => void) => Promise<void>;
  actions: {
    purchaseClothOrYarn: typeof purchaseClothOrYarn;
    issueToDyeing: typeof issueToDyeing;
    receiveFromDyeing: typeof receiveFromDyeing;
    recordPressing: typeof recordPressing;
    recordCuttingAndStitching: typeof recordCuttingAndStitching;
    recordPackaging: typeof recordPackaging;
    recordSale: typeof recordSale;
    cancelSaleDocument: typeof cancelSaleDocument;
    cancelPurchaseDocument: typeof cancelPurchaseDocument;
    recordPaymentOrExpense: typeof recordPaymentOrExpense;
    closeBusinessDay: typeof closeBusinessDay;
  };
}

const FactoryStoreContext = createContext<FactoryStoreValue | null>(null);
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Sends one save; repeats it if the connection drops. The same writeId can never be saved twice. Null = out of date. */
async function sendSave(base: number, records: SyncRecord[]): Promise<number | null> {
  const body = JSON.stringify({ base, writeId: crypto.randomUUID(), records });
  for (let attempt = 1; ; attempt += 1) {
    try {
      return (await apiRequest<{ version: number }>('/api/state', { method: 'POST', body })).version;
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      if (status === 409) return null;
      if ((status > 0 && status < 500) || attempt === 3) throw err;
      await wait(1000 * attempt);
    }
  }
}

/** `userId` is the signed-in person; null keeps the data unloaded. `demo` keeps made-up data in this tab only. */
export function FactoryStoreProvider({ userId, demo = false, children }: { userId: string | null; demo?: boolean; children: ReactNode }) {
  const { t } = useI18n();
  const [state, setState] = useState<FactoryState>(createEmptyFactoryState);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const current = useRef({ state, version: 0 });
  const saving = useRef(false);

  const commit = useCallback((next: FactoryState, version: number) => {
    current.current = { state: next, version };
    setState(next);
  }, []);

  const pull = useCallback(async () => {
    const since = current.current.version;
    const found: Array<SyncRecord & { v: number; n: number }> = [];
    let version: number | null = null;
    let from = `since=${since}`;
    for (let more = true; more; ) {
      const page = await apiRequest<{ version: number; records: typeof found; more: boolean }>(`/api/state?${from}`);
      // The first page's version: anything saved while later pages load is picked up by the next pull
      version ??= page.version;
      found.push(...page.records);
      const last = page.records.at(-1);
      from = `since=${last?.v}&after=${last?.n}`;
      more = page.more;
    }
    if (version === null || version <= current.current.version) return;
    found.sort((a, b) => a.n - b.n);
    commit(applyRecords(current.current.state, found), version);
  }, [commit]);

  // Shared database: load everything on sign-in, then keep picking up other people's saves
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const leave = () => {
      active = false;
      // Signed out: the next person must not see this data
      commit(createEmptyFactoryState(), 0);
      setReady(false);
    };
    if (demo) {
      void import('./demoData').then(({ createSeededFactoryState }) => {
        if (!active) return;
        commit(createSeededFactoryState(), 1);
        setReady(true);
      });
      return leave;
    }
    const refresh = () => {
      if (document.hidden) return;
      pull().then(
        () => {
          if (!active) return;
          setReady(true);
          setLoadError(null);
        },
        (err: unknown) => {
          if (active) setLoadError(err instanceof Error ? err.message : String(err));
        },
      );
    };
    refresh();
    const timer = window.setInterval(refresh, PULL_EVERY_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      leave();
    };
  }, [userId, demo, pull, commit]);

  const mutate = useCallback(
    async (fn: (draft: FactoryState) => void) => {
      // A double click must not post the same sale twice
      if (saving.current) throw new Error(t('errStillSaving'));
      saving.current = true;
      try {
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const base = current.current;
          const draft = structuredClone(base.state);
          fn(draft);

          const records = changedRecords(base.state, draft);
          if (records.length === 0) return;
          // The demo never talks to the server
          const version = demo ? base.version + 1 : await sendSave(base.version, records);
          if (version !== null) {
            commit(draft, version);
            return;
          }
          await pull();
        }
        throw new Error(t('errSaveFailed'));
      } finally {
        saving.current = false;
      }
    },
    [commit, pull, t, demo],
  );

  return (
    <FactoryStoreContext.Provider
      value={{
        state,
        ready,
        loadError,
        mutate,
        actions: {
          purchaseClothOrYarn,
          issueToDyeing,
          receiveFromDyeing,
          recordPressing,
          recordCuttingAndStitching,
          recordPackaging,
          recordSale,
          cancelSaleDocument,
          cancelPurchaseDocument,
          recordPaymentOrExpense,
          closeBusinessDay,
        },
      }}
    >
      {children}
    </FactoryStoreContext.Provider>
  );
}

export function useFactoryStore(): FactoryStoreValue {
  const ctx = useContext(FactoryStoreContext);
  if (!ctx) throw new Error('useFactoryStore must be used inside FactoryStoreProvider');
  return ctx;
}
