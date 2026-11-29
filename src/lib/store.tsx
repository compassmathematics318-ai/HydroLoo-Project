import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { db, loadData, tables } from './backend';
import { DEMO_ORG, emptyData, type Data } from './domain';
import type { CommunityRequest } from './advisories';
type Store = {
  data: Data;
  loading: boolean;
  error: string;
  lastSync: Date | null;
  refresh: () => Promise<void>;
  online: boolean;
  rememberRequest: (record: CommunityRequest) => void;
};
const Context = createContext<Store | null>(null);
export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(emptyData),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [lastSync, setLastSync] = useState<Date | null>(null),
    [online, setOnline] = useState(navigator.onLine);
  const pending = useRef<Promise<void> | null>(null);
  // Only accept a receipt returned by submitRequest after its Supabase read-back.
  const rememberRequest = useCallback((record: CommunityRequest) => {
    setData((current) => ({
      ...current,
      community_requests: [record, ...current.community_requests.filter((r) => r.id !== record.id)],
    }));
  }, []);
  const refresh = useCallback(async () => {
    if (pending.current) {
      await pending.current;
    }
    const work = (async () => {
      try {
        const next = await loadData();
        setData(next);
        setError('');
        setLastSync(new Date());
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not reach the database');
      } finally {
        setLoading(false);
      }
    })();
    pending.current = work;
    await work;
    if (pending.current === work) pending.current = null;
  }, []);
  useEffect(() => {
    void refresh();
    const onFocus = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const onOnline = () => {
      setOnline(true);
      void refresh();
    };
    const onOffline = () => setOnline(false);
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) void refresh();
    }, 30000);
    let channel: ReturnType<NonNullable<typeof db>['channel']> | undefined;
    let debounce: ReturnType<typeof setTimeout>;
    if (db && import.meta.env.VITE_ENABLE_REALTIME !== 'false') {
      channel = db.channel('hydroloo-demo');
      tables.forEach((table) =>
        channel!.on(
          'postgres_changes',
          { event: '*', schema: 'public', table, filter: `organization_id=eq.${DEMO_ORG}` },
          () => {
            clearTimeout(debounce);
            debounce = setTimeout(() => void refresh(), 250);
          },
        ),
      );
      channel.subscribe();
    }
    return () => {
      clearInterval(timer);
      clearTimeout(debounce);
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (channel) void db?.removeChannel(channel);
    };
  }, [refresh]);
  return (
    <Context.Provider value={{ data, loading, error, lastSync, refresh, online, rememberRequest }}>
      {children}
    </Context.Provider>
  );
}
export function useData() {
  const value = useContext(Context);
  if (!value) throw new Error('Missing DataProvider');
  return value;
}
