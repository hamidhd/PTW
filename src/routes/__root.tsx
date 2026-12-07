import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet, Link, createRootRouteWithContext, useRouter } from "@tanstack/react-router";
import React, { useState, useEffect, Suspense } from "react";
import {
  HardHat,
  LayoutDashboard,
  FilePlus2,
  Archive,
  Lock,
  Settings2,
  Info,
  UserCheck,
  Bell,
  CheckCheck,
} from "lucide-react";

import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { PtwProvider, usePtwDb } from "@/lib/ptw/use-ptw";
import { AuthGatekeeper } from "@/components/ptw/auth-gatekeeper";
import { APP_VERSION } from "@/lib/ptw/defaults";
import { toJalaliDateTime, fa } from "@/lib/ptw/date";

const LazyLoginModal = React.lazy(() =>
  import("@/components/ptw/login-modal").then((m) => ({ default: m.LoginModal })),
);
const LazyAboutModal = React.lazy(() =>
  import("@/components/ptw/about-modal").then((m) => ({ default: m.AboutModal })),
);

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">۴۰۴</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">صفحه پیدا نشد</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          صفحه‌ای که دنبال آن هستید وجود ندارد یا جابجا شده است.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            بازگشت به داشبورد
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-lg text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          این صفحه بارگذاری نشد
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          مشکلی در بارگذاری پیش آمد. می‌توانید دوباره تلاش کنید یا به داشبورد برگردید.
        </p>
        {error?.message && (
          <div className="mt-3 rounded border border-destructive/20 bg-destructive/10 p-2.5 text-left font-mono text-xs text-destructive dir-ltr overflow-x-auto max-h-32">
            {error.message}
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            تلاش دوباره
          </button>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            داشبورد
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

const NAV = [
  { to: "/", label: "داشبورد", icon: LayoutDashboard },
  { to: "/permits/new", label: "صدور مجوز", icon: FilePlus2 },
  { to: "/loto", label: "قفل و برچسب", icon: Lock },
  { to: "/archive", label: "بایگانی", icon: Archive },
  { to: "/settings", label: "تنظیمات", icon: Settings2 },
] as const;

function AppContent() {
  const { db, ready, notifications, markNotificationRead } = usePtwDb();
  const [loginOpen, setLoginOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const currentUser = db?.settings?.currentUser;
  const authConfig = db?.settings?.authConfig;

  const isRequireLogin = authConfig?.requireLogin !== false;
  const isAuthenticated = Boolean(currentUser?.isLoggedIn);

  if (ready && isRequireLogin && !isAuthenticated) {
    return <AuthGatekeeper />;
  }

  const hasSignRole = currentUser?.canSign ?? true;
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="min-h-screen bg-background">
      <header className="no-print sticky top-0 z-40 border-b border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 w-full lg:w-auto">
            <Link to="/" className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded bg-sidebar-primary text-sidebar-primary-foreground">
                <HardHat className="size-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold leading-tight">سامانه مجوز کار — PTW</span>
                  <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[11px] font-semibold text-primary-foreground border border-primary/30">
                    {APP_VERSION}
                  </span>
                </div>
                <span className="block text-xs text-sidebar-foreground/70">
                  واحد ایمنی و بهداشت حرفه‌ای (سرور شبکه LAN)
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative flex size-9 items-center justify-center rounded-lg border border-sidebar-border bg-sidebar-accent/60 hover:bg-sidebar-accent transition-colors"
                  title="اعلان‌های سامانه"
                >
                  <Bell className="size-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -left-1 flex min-w-4 h-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                      {fa(unreadCount)}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute left-0 top-11 z-50 w-80 rounded-xl border border-border bg-card p-3 text-card-foreground shadow-xl">
                    <div className="flex items-center justify-between border-b border-border pb-2 mb-2">
                      <span className="text-xs font-bold">
                        اعلان‌ها ({fa(unreadCount)} خوانده‌نشده)
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        بستن
                      </button>
                    </div>
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {notifications.length === 0 ? (
                        <p className="py-4 text-center text-xs text-muted-foreground">
                          اعلانی ثبت نشده است.
                        </p>
                      ) : (
                        notifications.slice(0, 15).map((n) => (
                          <div
                            key={n.id}
                            className={`rounded-lg border p-2.5 text-xs ${
                              n.isRead
                                ? "border-border bg-background/60 opacity-75"
                                : "border-primary/40 bg-primary/5"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-bold text-foreground">{n.title}</span>
                              {!n.isRead && (
                                <button
                                  type="button"
                                  onClick={() => void markNotificationRead(n.id)}
                                  className="text-[11px] text-primary hover:underline flex items-center gap-0.5 shrink-0"
                                >
                                  <CheckCheck className="size-3" />
                                  خواندم
                                </button>
                              )}
                            </div>
                            <p className="mt-1 text-muted-foreground leading-relaxed">
                              {n.message}
                            </p>
                            <span className="mt-1 block text-[10px] text-muted-foreground/70">
                              {toJalaliDateTime(n.createdAt)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="flex items-center gap-2 rounded-lg bg-sidebar-accent/60 hover:bg-sidebar-accent px-2.5 py-1.5 text-xs border border-sidebar-border transition-all text-right"
                title="کلیک کنید تا نقش یا کاربر جاری را تغییر دهید"
              >
                <div className="flex size-7 items-center justify-center rounded-full bg-primary/20 text-primary-foreground font-bold">
                  <UserCheck className="size-4" />
                </div>
                <div className="hidden sm:block">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold leading-none text-sidebar-foreground">
                      {currentUser?.name || "کاربر عمومی"}
                    </span>
                    {currentUser?.personnelCode && (
                      <span className="font-mono text-[10px] text-sidebar-foreground/60">
                        #{currentUser.personnelCode}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-sidebar-foreground/70 mt-0.5">
                    <span>{currentUser?.position || "مسئول"}</span>
                    {hasSignRole && (
                      <span className="text-emerald-400 font-semibold">• صاحب امضا</span>
                    )}
                  </div>
                </div>
                <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                  تغییر کاربر
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent/20 border border-accent/40 px-2.5 py-1.5 text-xs font-semibold text-sidebar-foreground transition-all hover:bg-accent/30"
                title="مشاهده اطلاعات نرم‌افزار"
              >
                <Info className="size-3.5 text-accent" />
                <span>درباره</span>
              </button>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                preload={false}
                activeOptions={{ exact: item.to === "/" }}
                className="flex items-center gap-2 rounded px-3 py-2 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                activeProps={{
                  className:
                    "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground",
                }}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="h-1 ptw-hatch opacity-80" />
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>

      {loginOpen && (
        <Suspense fallback={null}>
          <LazyLoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
        </Suspense>
      )}
      {aboutOpen && (
        <Suspense fallback={null}>
          <LazyAboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <PtwProvider>
      <QueryClientProvider client={queryClient}>
        <AppContent />
        <Toaster position="top-center" dir="rtl" richColors />
      </QueryClientProvider>
    </PtwProvider>
  );
}
