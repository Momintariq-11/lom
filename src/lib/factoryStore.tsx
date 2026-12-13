import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  cancelPurchaseDocument,
  cancelSaleDocument,
  closeBusinessDay,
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
import { createSeededFactoryState } from './seedFactoryData';

// v4: includes Knitting yarn lot, Electricity expense, and clean Chenab Rs 0 balance
const STORAGE_KEY = 'lom_factory_state_v4';
const CHANNEL_NAME = 'lom_factory_sync';

interface FactoryStoreValue {
  state: FactoryState;
  mutate: (fn: (draft: FactoryState) => void) => void;
  resetDemo: () => void;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => void;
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

function loadInitialState(): FactoryState {
  if (typeof localStorage === 'undefined') return createSeededFactoryState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeededFactoryState();
    const parsed = JSON.parse(raw) as FactoryState;
    if (!parsed || !Array.isArray(parsed.rolls) || !Array.isArray(parsed.lots)) {
      return createSeededFactoryState();
    }
    return parsed;
  } catch {
    return createSeededFactoryState();
  }
}

export function FactoryStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FactoryState>(() => loadInitialState());

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(CHANNEL_NAME);
    bc.onmessage = (ev) => {
      if (ev.data && typeof ev.data === 'object') {
        setState(ev.data as FactoryState);
      }
    };
    return () => bc.close();
  }, []);

  const persistAndBroadcast = useCallback((next: FactoryState) => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage(next);
      bc.close();
    }
  }, []);

  const mutate = useCallback(
    (fn: (draft: FactoryState) => void) => {
      setState((prev) => {
        const draft = structuredClone(prev);
        fn(draft);
        persistAndBroadcast(draft);
        return draft;
      });
    },
    [persistAndBroadcast],
  );

  const resetDemo = useCallback(() => {
    const fresh = createSeededFactoryState();
    setState(fresh);
    persistAndBroadcast(fresh);
  }, [persistAndBroadcast]);

  const exportBackupJson = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const importBackupJson = useCallback(
    (raw: string) => {
      const parsed = JSON.parse(raw) as FactoryState;
      if (!parsed || !Array.isArray(parsed.lots) || !Array.isArray(parsed.rolls)) {
        throw new Error('Invalid LOM backup JSON file');
      }
      setState(parsed);
      persistAndBroadcast(parsed);
    },
    [persistAndBroadcast],
  );

  return (
    <FactoryStoreContext.Provider
      value={{
        state,
        mutate,
        resetDemo,
        exportBackupJson,
        importBackupJson,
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
