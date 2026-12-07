import { createFileRoute } from "@tanstack/react-router";
import React, { Suspense } from "react";
import { FileText, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// بارگذاری تنبل مؤلفه بایگانی جهت کاهش حجم باندل اولیه و افزایش سرعت لود
const LazyArchiveView = React.lazy(() => import("@/components/ptw/archive-view"));

function ArchiveSkeleton() {
  return (
    <div
      className="space-y-4 animate-in fade-in duration-200"
      aria-label="در حال بارگذاری بایگانی..."
    >
      {/* اسکلت سربرگ */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <FileText className="size-6 text-muted-foreground/50 animate-pulse" />
            <Skeleton className="h-7 w-40 rounded-md" />
          </div>
          <Skeleton className="h-4 w-60 rounded-md" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-8 w-28 rounded-md" />
          <Skeleton className="h-8 w-28 rounded-md" />
        </div>
      </div>

      {/* اسکلت فیلترها */}
      <Card className="border-border shadow-xs">
        <CardContent className="grid gap-2.5 p-3 sm:p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/40" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
          <Skeleton className="h-9 w-full rounded-md" />
          <Skeleton className="h-9 w-full rounded-md" />
          <Skeleton className="h-9 w-full rounded-md" />
        </CardContent>
      </Card>

      {/* اسکلت ردیف‌های بایگانی */}
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="rounded-lg border border-border bg-card p-3.5 space-y-2.5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-24 rounded" />
                <Skeleton className="h-4 w-16 rounded" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-4 w-3/4 rounded" />
            <div className="flex items-center gap-3 pt-1">
              <Skeleton className="h-3 w-20 rounded" />
              <Skeleton className="h-3 w-24 rounded" />
              <Skeleton className="h-3 w-32 rounded" />
              <Skeleton className="h-3 w-40 rounded mr-auto" />
            </div>
          </div>
        ))}
      </div>

      {/* اسکلت نوار صفحه‌بندی */}
      <div className="flex items-center justify-between border-t border-border pt-3">
        <Skeleton className="h-4 w-44 rounded" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-16 rounded" />
          <Skeleton className="h-8 w-16 rounded" />
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/archive")({
  head: () => ({
    meta: [
      { title: "بایگانی مجوزهای کار | سامانه PTW" },
      {
        name: "description",
        content: "جستجو و فیلتر بایگانی مجوزهای کار و برون‌بری خروجی اکسل و پشتیبان.",
      },
      { property: "og:title", content: "بایگانی مجوزهای کار | سامانه PTW" },
      { property: "og:description", content: "آرشیو کامل مجوزهای صادرشده، باطل‌شده و بسته‌شده." },
    ],
  }),
  component: function ArchiveRouteComponent() {
    return (
      <Suspense fallback={<ArchiveSkeleton />}>
        <LazyArchiveView />
      </Suspense>
    );
  },
});
