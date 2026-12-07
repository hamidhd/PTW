import { DEFAULT_SETTINGS, STATUS_LABEL, permitTypeShort } from "./defaults";
import { toJalaliDateTime } from "./date";
import type { PtwDatabase, Permit } from "./types";

export const emptyDb = (): PtwDatabase => ({
  version: 1,
  permits: [],
  settings: DEFAULT_SETTINGS,
});

export function exportDb(db: PtwDatabase) {
  try {
    const blob = new Blob([JSON.stringify(db, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ptw-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  } catch (err) {
    console.error("Export DB error:", err);
  }
}

export function exportCsv(permits: Permit[]) {
  try {
    const head = [
      "شماره مجوز",
      "نوع مجوز",
      "واحد عملیاتی",
      "محل دقیق",
      "شرح کار",
      "پیمانکار / مجری",
      "نام سرپرست",
      "تاریخ شروع",
      "تاریخ پایان",
      "وضعیت",
    ];
    const rows = (permits || []).map((p) => [
      p?.number ?? "",
      permitTypeShort(p?.type, p?.customTypeTitle),
      p?.unit ?? "",
      p?.location ?? "",
      String(p?.description ?? "").replace(/[\r\n]+/g, " "),
      p?.contractor ?? "",
      p?.supervisorName ?? "",
      toJalaliDateTime(p?.startAt),
      toJalaliDateTime(p?.endAt),
      p?.status && STATUS_LABEL[p.status] ? STATUS_LABEL[p.status] : (p?.status ?? ""),
    ]);
    const csv = [head, ...rows]
      .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ptw-archive-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  } catch (err) {
    console.error("Export CSV error:", err);
  }
}

export function importDbFromFile(file: File): Promise<PtwDatabase> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result)) as Partial<PtwDatabase> & {
          workPermits?: Permit[];
        };
        const permits = Array.isArray(raw?.permits)
          ? raw.permits
          : Array.isArray(raw?.workPermits)
            ? raw.workPermits
            : null;
        if (!permits) throw new Error("bad");
        resolve({
          version: 1,
          permits,
          settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) },
        });
      } catch {
        reject(new Error("فایل پشتیبان معتبر نیست"));
      }
    };
    reader.onerror = () => reject(new Error("خواندن فایل ناموفق بود"));
    reader.readAsText(file);
  });
}
