import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import {
  bulkDeleteWorkPermitsApi,
  createLotoRecordApi,
  createWorkPermitApi,
  deleteLotoRecordApi,
  deleteWorkPermitApi,
  fetchLotoRecordsApi,
  fetchNotificationsApi,
  fetchSettingsApi,
  fetchWorkPermitsApi,
  markNotificationAsReadApi,
  resetWorkPermitsApi,
  updateLotoRecordApi,
  updateSettingsApi,
  updateWorkPermitApi,
  type LotoRecordDto,
  type NotificationDto,
} from "../api";
import { emptyDb } from "./storage";
import type { CurrentUser, Permit, PtwDatabase, Settings } from "./types";

export interface SyncState {
  connected: boolean;
  busy: boolean;
  lastSyncAt: string | null;
  error: string | null;
}

export interface PtwContextType {
  db: PtwDatabase;
  lotoRecords: LotoRecordDto[];
  notifications: NotificationDto[];
  ready: boolean;
  upsertPermit: (permit: Permit) => Promise<void>;
  deletePermit: (id: string) => Promise<void>;
  bulkDeletePermits: (ids: string[]) => Promise<number>;
  updateSettings: (settings: Settings) => Promise<void>;
  setCurrentUser: (user: CurrentUser) => void;
  replaceDb: (next: PtwDatabase) => Promise<void>;
  resetDatabase: () => Promise<void>;
  createLotoRecord: (record: Partial<LotoRecordDto>) => Promise<LotoRecordDto | null>;
  updateLotoRecord: (id: string, record: Partial<LotoRecordDto>) => Promise<LotoRecordDto | null>;
  deleteLotoRecord: (id: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  sync: SyncState;
  runSync: (silent?: boolean) => Promise<void>;
}

const PtwContext = createContext<PtwContextType | null>(null);

export function PtwProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<PtwDatabase>(emptyDb);
  const [lotoRecords, setLotoRecords] = useState<LotoRecordDto[]>([]);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [ready, setReady] = useState(false);
  const [sync, setSync] = useState<SyncState>({
    connected: true,
    busy: false,
    lastSyncAt: null,
    error: null,
  });

  // نشست کاربر جاری در حافظه تب (بدون ذخیره در localStorage و بدون تداخل بین کلاینت‌های شبکه LAN)
  const localCurrentUserRef = useRef<CurrentUser | null>(null);
  const runningRef = useRef(false);

  const runSync = useCallback(async (silent = true) => {
    if (runningRef.current) return;
    runningRef.current = true;
    if (!silent) {
      setSync((s) => ({ ...s, busy: true }));
    }

    try {
      const [permits, loto, settings, notifs] = await Promise.all([
        fetchWorkPermitsApi(),
        fetchLotoRecordsApi(),
        fetchSettingsApi(),
        fetchNotificationsApi(),
      ]);

      const { settingsUpdatedAt, ...cleanSettings } = settings;
      const effectiveSettings: Settings = {
        ...cleanSettings,
        currentUser: localCurrentUserRef.current ?? cleanSettings.currentUser,
      };

      setDb({
        version: 1,
        permits,
        settings: effectiveSettings,
        settingsUpdatedAt,
      });
      setLotoRecords(loto);
      setNotifications(notifs);
      setReady(true);
      setSync({
        connected: true,
        busy: false,
        lastSyncAt: new Date().toISOString(),
        error: null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "خطا در ارتباط با سرور";
      setReady(true);
      setSync((s) => ({
        ...s,
        connected: false,
        busy: false,
        error: message,
      }));
      if (!silent) {
        toast.error(message);
      }
    } finally {
      runningRef.current = false;
    }
  }, []);

  useEffect(() => {
    void runSync(true);
    const interval = window.setInterval(() => {
      void runSync(true);
    }, 15000);
    const onFocus = () => {
      void runSync(true);
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [runSync]);

  const setCurrentUser = useCallback((user: CurrentUser) => {
    localCurrentUserRef.current = user;
    setDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        currentUser: user,
      },
    }));
  }, []);

  const upsertPermit = useCallback(
    async (permit: Permit) => {
      const existsInState = db.permits.some((p) => p.id === permit.id);
      setDb((prev) => {
        const exists = prev.permits.some((p) => p.id === permit.id);
        return {
          ...prev,
          permits: exists
            ? prev.permits.map((p) => (p.id === permit.id ? permit : p))
            : [permit, ...prev.permits],
        };
      });

      try {
        const saved = existsInState
          ? await updateWorkPermitApi(permit.id, permit)
          : await createWorkPermitApi(permit);

        setDb((prev) => {
          const exists = prev.permits.some((p) => p.id === saved.id);
          return {
            ...prev,
            permits: exists
              ? prev.permits.map((p) => (p.id === saved.id ? saved : p))
              : [saved, ...prev.permits],
          };
        });

        const [loto, notifs] = await Promise.all([fetchLotoRecordsApi(), fetchNotificationsApi()]);
        setLotoRecords(loto);
        setNotifications(notifs);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در ذخیره مجوز کار در سرور");
        await runSync(true);
      }
    },
    [db.permits, runSync],
  );

  const deletePermit = useCallback(
    async (id: string) => {
      setDb((prev) => ({
        ...prev,
        permits: prev.permits.filter((p) => p.id !== id),
      }));
      try {
        await deleteWorkPermitApi(id);
        const [loto, notifs] = await Promise.all([fetchLotoRecordsApi(), fetchNotificationsApi()]);
        setLotoRecords(loto);
        setNotifications(notifs);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در حذف مجوز کار");
        await runSync(true);
      }
    },
    [runSync],
  );

  const bulkDeletePermits = useCallback(
    async (ids: string[]): Promise<number> => {
      if (ids.length === 0) return 0;
      try {
        const res = await bulkDeleteWorkPermitsApi(ids);
        await runSync(true);
        return res.deletedCount ?? ids.length;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در حذف گروهی مجوزها");
        return 0;
      }
    },
    [runSync],
  );

  const updateSettings = useCallback(
    async (settings: Settings) => {
      if (settings.currentUser) {
        localCurrentUserRef.current = settings.currentUser;
      }
      setDb((prev) => ({
        ...prev,
        settings,
        settingsUpdatedAt: new Date().toISOString(),
      }));

      try {
        const saved = await updateSettingsApi(settings);
        const { settingsUpdatedAt, ...cleanSettings } = saved;
        setDb((prev) => ({
          ...prev,
          settings: {
            ...cleanSettings,
            currentUser: localCurrentUserRef.current ?? cleanSettings.currentUser,
          },
          settingsUpdatedAt,
        }));
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات در سرور");
        await runSync(true);
      }
    },
    [runSync],
  );

  const replaceDb = useCallback(
    async (next: PtwDatabase) => {
      try {
        if (next.settings) {
          await updateSettingsApi(next.settings);
        }
        const existingPermits = await fetchWorkPermitsApi();
        const existingIds = new Set(existingPermits.map((p) => p.id));
        for (const permit of next.permits || []) {
          if (existingIds.has(permit.id)) {
            await updateWorkPermitApi(permit.id, permit);
          } else {
            await createWorkPermitApi(permit);
          }
        }
        await runSync(false);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در بازیابی اطلاعات به سرور");
      }
    },
    [runSync],
  );

  const resetDatabase = useCallback(async () => {
    try {
      const data = await resetWorkPermitsApi();
      localCurrentUserRef.current = data.settings.currentUser;
      setDb({
        version: 1,
        permits: data.workPermits,
        settings: data.settings,
        settingsUpdatedAt: new Date().toISOString(),
      });
      setLotoRecords(data.lotoRecords);
      setNotifications(data.notifications);
      setSync({
        connected: true,
        busy: false,
        lastSyncAt: new Date().toISOString(),
        error: null,
      });
      toast.success("پایگاه‌داده به داده‌های اولیه بازنشانی شد");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در بازنشانی داده‌های اولیه");
    }
  }, []);

  const createLotoRecord = useCallback(
    async (record: Partial<LotoRecordDto>): Promise<LotoRecordDto | null> => {
      try {
        const created = await createLotoRecordApi(record);
        await runSync(true);
        return created;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در ثبت رکورد LOTO");
        return null;
      }
    },
    [runSync],
  );

  const updateLotoRecord = useCallback(
    async (id: string, record: Partial<LotoRecordDto>): Promise<LotoRecordDto | null> => {
      try {
        const updated = await updateLotoRecordApi(id, record);
        await runSync(true);
        return updated;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در بروزرسانی رکورد LOTO");
        return null;
      }
    },
    [runSync],
  );

  const deleteLotoRecord = useCallback(
    async (id: string) => {
      try {
        await deleteLotoRecordApi(id);
        await runSync(true);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در حذف رکورد LOTO");
      }
    },
    [runSync],
  );

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    try {
      await markNotificationAsReadApi(id);
    } catch {
      // ignore transient notification error
    }
  }, []);

  const contextValue = useMemo<PtwContextType>(
    () => ({
      db,
      lotoRecords,
      notifications,
      ready,
      upsertPermit,
      deletePermit,
      bulkDeletePermits,
      updateSettings,
      setCurrentUser,
      replaceDb,
      resetDatabase,
      createLotoRecord,
      updateLotoRecord,
      deleteLotoRecord,
      markNotificationRead,
      sync,
      runSync,
    }),
    [
      db,
      lotoRecords,
      notifications,
      ready,
      upsertPermit,
      deletePermit,
      bulkDeletePermits,
      updateSettings,
      setCurrentUser,
      replaceDb,
      resetDatabase,
      createLotoRecord,
      updateLotoRecord,
      deleteLotoRecord,
      markNotificationRead,
      sync,
      runSync,
    ],
  );

  return <PtwContext.Provider value={contextValue}>{children}</PtwContext.Provider>;
}

export function usePtwDb(): PtwContextType {
  const ctx = useContext(PtwContext);
  if (!ctx) {
    return {
      db: emptyDb(),
      lotoRecords: [],
      notifications: [],
      ready: false,
      upsertPermit: async () => {},
      deletePermit: async () => {},
      bulkDeletePermits: async () => 0,
      updateSettings: async () => {},
      setCurrentUser: () => {},
      replaceDb: async () => {},
      resetDatabase: async () => {},
      createLotoRecord: async () => null,
      updateLotoRecord: async () => null,
      deleteLotoRecord: async () => {},
      markNotificationRead: async () => {},
      sync: { connected: false, busy: false, lastSyncAt: null, error: null },
      runSync: async () => {},
    };
  }
  return ctx;
}
