import { Link } from "@tanstack/react-router";
import React, { useMemo, useState, useDeferredValue, useCallback } from "react";
import {
  Download,
  Search,
  ChevronRight,
  ChevronLeft,
  FileText,
  AlertCircle,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/ptw/status-badge";
import { usePtwDb } from "@/lib/ptw/use-ptw";
import { PERMIT_TYPES, STATUS_LABEL, permitTypeShort } from "@/lib/ptw/defaults";
import { exportCsv } from "@/lib/ptw/storage";
import { getWorkPermitsExportUrl } from "@/lib/api";
import { toJalaliDateTime, fa } from "@/lib/ptw/date";
import type { Permit } from "@/lib/ptw/types";
import { toast } from "sonner";

const PAGE_SIZE_OPTIONS = [15, 25, 50, 100];

const PermitArchiveCard = React.memo(function PermitArchiveCard({
  permit,
  selected,
  onToggleSelect,
}: {
  permit: Permit;
  selected: boolean;
  onToggleSelect: (id: string, checked: boolean) => void;
}) {
  const shortType = permitTypeShort(permit.type, permit.customTypeTitle);
  const startStr = toJalaliDateTime(permit.startAt);
  const endStr = toJalaliDateTime(permit.endAt);

  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-border bg-card p-3.5 transition-colors hover:border-primary/50 hover:bg-muted/30 shadow-xs">
      <Checkbox
        checked={selected}
        onCheckedChange={(v) => onToggleSelect(permit.id, Boolean(v))}
        className="mt-1"
        aria-label={`انتخاب مجوز ${permit.number}`}
      />
      <Link
        to="/permits/$permitId"
        params={{ permitId: permit.id }}
        preload={false}
        className="flex-1 min-w-0 block"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-bold text-foreground">
              {permit.number || "—"}
            </span>
            <span className="rounded bg-secondary px-2 py-0.5 text-xs text-secondary-foreground font-medium">
              {shortType}
            </span>
          </div>
          <StatusBadge status={permit.status} />
        </div>

        <p className="mt-1.5 line-clamp-1 text-sm font-medium text-foreground/90">
          {permit.description || "بدون شرح"}
        </p>

        <div className="mt-2 text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium text-foreground/70">{permit.unit || "—"}</span>
          <span>•</span>
          <span>{permit.location || "—"}</span>
          <span>•</span>
          <span>
            {permit.contractor
              ? `پیمانکار: ${permit.contractor}`
              : permit.supervisorName
                ? `سرپرست: ${permit.supervisorName}`
                : "مجری مشخص نیست"}
          </span>
          <span>•</span>
          <span dir="ltr" className="font-mono text-[11px]">
            {startStr} تا {endStr}
          </span>
        </div>
      </Link>
    </div>
  );
});

export default function ArchiveView() {
  const { db, bulkDeletePermits } = usePtwDb();
  const [q, setQ] = useState("");
  const deferredQ = useDeferredValue(q);
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [unit, setUnit] = useState("all");
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const permits = useMemo(() => (Array.isArray(db?.permits) ? db.permits : []), [db?.permits]);

  const list = useMemo(() => {
    const query = deferredQ.trim().toLowerCase();

    return permits.filter((p) => {
      if (!p || !p.id) return false;
      if (query) {
        const text =
          `${p.number || ""} ${p.description || ""} ${p.location || ""} ${p.contractor || ""} ${p.supervisorName || ""} ${p.unit || ""}`.toLowerCase();
        if (!text.includes(query)) return false;
      }
      if (type !== "all" && p.type !== type) return false;
      if (status !== "all" && p.status !== status) return false;
      if (unit !== "all" && p.unit !== unit) return false;
      return true;
    });
  }, [permits, deferredQ, type, status, unit]);

  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  const pagedList = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return list.slice(start, start + pageSize);
  }, [list, currentPage, pageSize]);

  const handleToggleSelect = useCallback((id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id),
    );
  }, []);

  const handleBulkDelete = useCallback(async () => {
    if (selectedIds.length === 0) return;
    const count = await bulkDeletePermits(selectedIds);
    setSelectedIds([]);
    if (count > 0) {
      toast.success(`${fa(count)} مجوز با موفقیت حذف شد`);
    }
  }, [selectedIds, bulkDeletePermits]);

  const handleExportCsv = useCallback(() => {
    try {
      if (list.length === 0) {
        toast.info("موردی برای خروجی اکسل وجود ندارد");
        return;
      }
      exportCsv(list);
      toast.success("فایل اکسل (CSV) با موفقیت دانلود شد");
    } catch {
      toast.error("خطا در ایجاد خروجی اکسل");
    }
  }, [list]);

  const handleExportServerJson = useCallback(() => {
    const a = document.createElement("a");
    a.href = getWorkPermitsExportUrl();
    a.download = `ptw-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success("دریافت خروجی JSON کامل از سرور آغاز شد");
  }, []);

  const handleResetFilters = useCallback(() => {
    setQ("");
    setType("all");
    setStatus("all");
    setUnit("all");
    setPage(1);
  }, []);

  const totalPermits = permits.length;
  const unitsList = useMemo(() => {
    const raw = Array.isArray(db?.settings?.units) ? db.settings.units : [];
    return Array.from(
      new Set(raw.filter((u): u is string => typeof u === "string" && u.trim().length > 0)),
    );
  }, [db?.settings?.units]);

  const hasActiveFilters = q !== "" || type !== "all" || status !== "all" || unit !== "all";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="size-6 text-primary" />
            بایگانی مجوزها
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            {fa(list.length)} مجوز از مجموع {fa(totalPermits)} مورد در دسترس است.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {selectedIds.length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => void handleBulkDelete()}
              className="gap-1.5 text-xs"
            >
              <Trash2 className="size-3.5" />
              حذف گروهی ({fa(selectedIds.length)})
            </Button>
          )}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              className="gap-1.5 text-xs"
            >
              <RotateCcw className="size-3.5" />
              پاکسازی فیلترها
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleExportCsv} className="gap-1.5 text-xs">
            <Download className="size-3.5" />
            خروجی اکسل (CSV)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportServerJson}
            className="gap-1.5 text-xs"
          >
            <Download className="size-3.5" />
            خروجی JSON سرور
          </Button>
        </div>
      </div>

      <Card className="border-border shadow-xs">
        <CardContent className="grid gap-2.5 p-3 sm:p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="جستجو در شماره، شرح، محل، پیمانکار…"
              className="pr-9 h-9 text-xs"
            />
          </div>

          <Select
            value={type}
            onValueChange={(v) => {
              setType(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="نوع مجوز" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه انواع مجوز</SelectItem>
              {PERMIT_TYPES.map((t) => (
                <SelectItem key={t.id} value={t.id} className="text-xs">
                  {t.short}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="وضعیت" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه وضعیت‌ها</SelectItem>
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <SelectItem key={k} value={k} className="text-xs">
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={unit}
            onValueChange={(v) => {
              setUnit(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="واحد عملیاتی" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه واحدها</SelectItem>
              {unitsList.map((u) => (
                <SelectItem key={u} value={u} className="text-xs">
                  {u}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {list.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-12 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
              <AlertCircle className="size-8 text-muted-foreground/40" />
              <span>مجوزی مطابق شرایط فیلتر انتخاب‌شده یافت نشد.</span>
              {hasActiveFilters && (
                <Button variant="link" size="sm" onClick={handleResetFilters} className="text-xs">
                  نمایش تمام مجوزها
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          pagedList.map((p) => (
            <PermitArchiveCard
              key={p.id}
              permit={p}
              selected={selectedIds.includes(p.id)}
              onToggleSelect={handleToggleSelect}
            />
          ))
        )}
      </div>

      {list.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>
              صفحه {fa(currentPage)} از {fa(totalPages)} ({fa(list.length)} مجوز)
            </span>
            <div className="flex items-center gap-1.5">
              <span>نمایش در صفحه:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-7 rounded border border-input bg-background px-1.5 text-xs"
              >
                {PAGE_SIZE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="h-8 text-xs gap-1"
            >
              <ChevronRight className="size-3.5" />
              قبلی
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="h-8 text-xs gap-1"
            >
              بعدی
              <ChevronLeft className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
