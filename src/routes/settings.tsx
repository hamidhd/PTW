import { createFileRoute } from "@tanstack/react-router";
import React, { Suspense } from "react";
import { Building2 } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// بارگذاری تنبل مؤلفه تنظیمات به همراه ماژول‌های پرسنل، گردش کار و وب‌کم
const LazySettingsView = React.lazy(() => import("@/components/ptw/settings-view"));

function SettingsSkeleton() {
  return (
    <div
      className="space-y-4 animate-in fade-in duration-200"
      aria-label="در حال بارگذاری تنظیمات..."
    >
      {/* اسکلت سربرگ */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Building2 className="size-6 text-muted-foreground/50 animate-pulse" />
            <Skeleton className="h-7 w-52 rounded-md" />
          </div>
          <Skeleton className="h-4 w-72 rounded-md" />
        </div>
        <Skeleton className="h-8 w-28 rounded-md" />
      </div>

      {/* اسکلت تب‌ها */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 p-1 bg-muted/60 rounded-xl">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-8 rounded-lg" />
        ))}
      </div>

      {/* اسکلت کارت‌های تنظیمات فعال */}
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-3 space-y-2">
            <Skeleton className="h-5 w-48 rounded" />
            <Skeleton className="h-3 w-80 rounded" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-36 rounded" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-44 rounded" />
              <Skeleton className="h-8 w-32 rounded-md" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3 space-y-2">
            <Skeleton className="h-5 w-40 rounded" />
            <Skeleton className="h-3 w-64 rounded" />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-6 w-24 rounded-md" />
              ))}
            </div>
            <div className="flex gap-2 pt-2">
              <Skeleton className="h-8 w-64 rounded-md" />
              <Skeleton className="h-8 w-24 rounded-md" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "تنظیمات سامانه مجوز کار | PTW" },
      {
        name: "description",
        content: "تنظیم نام شرکت، واحدها، مراحل گردش تایید، مدت اعتبار و پشتیبان‌گیری داده‌ها.",
      },
      { property: "og:title", content: "تنظیمات سامانه مجوز کار | PTW" },
      { property: "og:description", content: "پیکربندی گردش کار و مراحل امضای مجوزها." },
    ],
  }),
  component: function SettingsRouteComponent() {
    return (
      <Suspense fallback={<SettingsSkeleton />}>
        <LazySettingsView />
      </Suspense>
    );
  },
});
