import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Lock, Plus, Trash2, Unlock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePtwDb } from "@/lib/ptw/use-ptw";
import { toJalaliDateTime, fa } from "@/lib/ptw/date";

export const Route = createFileRoute("/loto")({
  head: () => ({
    meta: [
      { title: "قفل و برچسب فعال (LOTO) | سامانه PTW" },
      {
        name: "description",
        content: "فهرست تمام قفل‌های LOTO فعال و باز شده روی تجهیزات کارخانه.",
      },
      { property: "og:title", content: "قفل و برچسب فعال (LOTO) | سامانه PTW" },
      { property: "og:description", content: "پایش قفل‌های ایزولاسیون انرژی تجهیزات." },
    ],
  }),
  component: LotoPage,
});

function LotoPage() {
  const { db, lotoRecords, createLotoRecord, updateLotoRecord, deleteLotoRecord } = usePtwDb();
  const permits = useMemo(() => (Array.isArray(db?.permits) ? db.permits : []), [db?.permits]);
  const permitMap = useMemo(() => new Map(permits.map((p) => [p.id, p])), [permits]);

  const [equipmentId, setEquipmentId] = useState("");
  const [lockType, setLockType] = useState("");
  const [tagNumber, setTagNumber] = useState("");
  const [permitId, setPermitId] = useState("");

  const rows = useMemo(() => {
    const seen = new Set<string>();
    const combined: Array<{
      id: string;
      permitId: string;
      permitNumber: string;
      unit: string;
      equipment: string;
      lockNumber: string;
      tagNumber: string;
      energySources: string[];
      appliedBy: string;
      appliedAt: string;
      released: boolean;
      releasedAt?: string | null;
      releasedBy?: string | null;
      hasPermitLink: boolean;
    }> = [];

    for (const r of lotoRecords) {
      seen.add(r.id);
      const linked = permitMap.get(r.permitId);
      combined.push({
        id: r.id,
        permitId: r.permitId,
        permitNumber: linked?.number || (r.permitId === "standalone" ? "مستقل" : r.permitId),
        unit: linked?.unit || "سایت کارخانه",
        equipment: r.equipmentId,
        lockNumber: r.lockType,
        tagNumber: r.tagNumber,
        energySources: Array.isArray(r.energySources) ? r.energySources : [],
        appliedBy: r.appliedBy,
        appliedAt: r.appliedAt,
        released: r.status === "released",
        releasedAt: r.removedAt,
        releasedBy: r.removedBy,
        hasPermitLink: Boolean(linked),
      });
    }

    for (const p of permits) {
      for (const l of p.lotoLocks || []) {
        if (seen.has(l.id)) continue;
        combined.push({
          id: l.id,
          permitId: p.id,
          permitNumber: p.number,
          unit: p.unit,
          equipment: l.equipment,
          lockNumber: l.lockNumber,
          tagNumber: l.tagNumber,
          energySources: Array.isArray(l.energySources) ? l.energySources : [],
          appliedBy: l.appliedBy,
          appliedAt: l.appliedAt,
          released: l.released,
          releasedAt: l.releasedAt,
          releasedBy: l.releasedBy,
          hasPermitLink: true,
        });
      }
    }

    return combined;
  }, [lotoRecords, permits, permitMap]);

  const open = rows.filter((r) => !r.released);
  const released = rows.filter((r) => r.released);

  const handleAddLoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!equipmentId.trim()) {
      toast.error("نام تجهیز الزامی است");
      return;
    }
    const created = await createLotoRecord({
      permitId: permitId || "standalone",
      equipmentId: equipmentId.trim(),
      lockType: lockType.trim() || `LOTO-${Date.now().toString().slice(-4)}`,
      tagNumber: tagNumber.trim() || `TAG-${Date.now().toString().slice(-4)}`,
      appliedBy: db.settings?.currentUser?.name || "مسئول LOTO",
      appliedAt: new Date().toISOString(),
      status: "active",
      energySources: ["الکتریکی"],
    });
    if (created) {
      setEquipmentId("");
      setLockType("");
      setTagNumber("");
      setPermitId("");
      toast.success("قفل LOTO جدید با موفقیت ثبت شد");
    }
  };

  const handleRelease = async (id: string) => {
    const actor = db.settings?.currentUser?.name || "مسئول LOTO";
    const updated = await updateLotoRecord(id, {
      status: "released",
      removedBy: actor,
      removedAt: new Date().toISOString(),
    });
    if (updated) {
      toast.success("قفل LOTO باز شد");
    }
  };

  const handleDelete = async (id: string) => {
    await deleteLotoRecord(id);
    toast.success("رکورد LOTO حذف شد");
  };

  const Row = ({ item }: { item: (typeof rows)[number] }) => {
    const energy = item.energySources.join("، ") || "—";
    return (
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border p-3 transition-colors ${
          item.released ? "border-border bg-muted/40" : "border-destructive/40"
        }`}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {item.hasPermitLink ? (
              <Link
                to="/permits/$permitId"
                params={{ permitId: item.permitId }}
                preload={false}
                className="text-sm font-bold hover:text-primary hover:underline"
              >
                {item.equipment || "تجهیز نامشخص"} — قفل {item.lockNumber || "—"}
              </Link>
            ) : (
              <span className="text-sm font-bold">
                {item.equipment || "تجهیز نامشخص"} — قفل {item.lockNumber || "—"}
              </span>
            )}
            <span className="font-mono text-xs text-muted-foreground">
              [{item.permitNumber}] {item.tagNumber ? `• برچسب ${item.tagNumber}` : ""}
            </span>
          </div>
          <div className="text-xs text-muted-foreground">
            {item.unit} | منابع انرژی: {energy} | قفل‌گذار: {item.appliedBy || "—"} | اعمال:{" "}
            {toJalaliDateTime(item.appliedAt)}
            {item.released &&
              ` | باز شده توسط ${item.releasedBy || "—"} در ${toJalaliDateTime(item.releasedAt || undefined)}`}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!item.released && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleRelease(item.id)}
              className="h-7 text-xs gap-1"
            >
              <Unlock className="size-3.5" />
              باز کردن قفل
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void handleDelete(item.id)}
            className="h-7 px-2 text-destructive hover:bg-destructive/10"
            title="حذف رکورد"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">قفل و برچسب (LOTO)</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {fa(open.length)} قفل فعال و {fa(released.length)} قفل باز شده در پایگاه‌داده سرور ثبت شده
          است.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="size-4 text-primary" />
            ثبت سریع قفل و برچسب جدید
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddLoto} className="grid gap-3 sm:grid-cols-4 items-end">
            <div>
              <Label className="text-xs">نام / شناسه تجهیز *</Label>
              <Input
                value={equipmentId}
                onChange={(e) => setEquipmentId(e.target.value)}
                placeholder="مثال: تابلو اصلی کوره ۱"
                className="mt-1 h-8 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">شماره / نوع قفل</Label>
              <Input
                value={lockType}
                onChange={(e) => setLockType(e.target.value)}
                placeholder="مثال: LOTO-E-201"
                className="mt-1 h-8 text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs">شماره برچسب (Tag)</Label>
              <Input
                value={tagNumber}
                onChange={(e) => setTagNumber(e.target.value)}
                placeholder="مثال: TAG-1405-10"
                className="mt-1 h-8 text-xs font-mono"
              />
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <Label className="text-xs">مرتبط با مجوز</Label>
                <select
                  value={permitId}
                  onChange={(e) => setPermitId(e.target.value)}
                  className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="">مستقل (بدون مجوز)</option>
                  {permits.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.number}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" size="sm" className="h-8 text-xs gap-1 self-end">
                <Plus className="size-3.5" />
                ثبت
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="size-4 text-destructive" />
            قفل‌های فعال
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {open.length === 0 && (
            <p className="text-sm text-muted-foreground">هیچ قفل فعالی وجود ندارد.</p>
          )}
          {open.map((r) => (
            <Row key={r.id} item={r} />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Unlock className="size-4" />
            قفل‌های باز شده
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {released.length === 0 && (
            <p className="text-sm text-muted-foreground">موردی ثبت نشده است.</p>
          )}
          {released.map((r) => (
            <Row key={r.id} item={r} />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
