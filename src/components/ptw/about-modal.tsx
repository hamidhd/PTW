import {
  Info,
  Download,
  ShieldCheck,
  Smartphone,
  Monitor,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  HardHat,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { APP_VERSION } from "@/lib/ptw/defaults";

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  const currentVersion = APP_VERSION;
  const githubReleaseUrl = "https://github.com/rafiyanhamid1989/Ptw-system-/releases/latest";

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto font-sans dir-rtl text-right">
        <DialogHeader className="text-right">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <HardHat className="size-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <DialogTitle className="text-xl font-bold">
                  درباره سامانه PTW و به‌روزرسانی‌ها
                </DialogTitle>
                <Badge
                  variant="outline"
                  className="border-primary/40 text-primary font-mono text-xs"
                >
                  {currentVersion}
                </Badge>
              </div>
              <DialogDescription className="mt-1 text-xs text-muted-foreground">
                سامانه هوشمند مدیریت مجوزهای کار (PTW) و قفل و برچسب (LOTO) واحد ایمنی و بهداشت
                حرفه‌ای
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5 my-2">
          {/* کارت لینک‌های دانلود مستقیم */}
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Download className="size-4 text-primary" />
                دریافت مستقیم نسخه‌های نصبی نرم‌افزار
              </div>
              <span className="text-xs text-muted-foreground font-semibold">
                اماده دانلود آفلاین
              </span>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              با هر بار به‌روزرسانی در مخزن گیتهاب، نسخه‌های نصبی اندروید و ویندوز به صورت کاملاً
              خودکار کامپایل شده و آماده دانلود می‌باشند.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <a
                href={githubReleaseUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-2.5 text-xs font-semibold text-foreground transition-all hover:border-primary hover:bg-primary/5"
              >
                <div className="flex items-center gap-2">
                  <Smartphone className="size-4 text-emerald-600" />
                  <span>نسخه اندروید (.apk)</span>
                </div>
                <ExternalLink className="size-3.5 text-muted-foreground" />
              </a>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-2.5 text-xs font-semibold text-foreground">
                <div className="flex items-center gap-2">
                  <Monitor className="size-4 text-blue-600" />
                  <span>نسخه سرور شبکه داخلی LAN (Express + SQLite + PM2)</span>
                </div>
              </div>
            </div>
          </div>

          {/* گزارش تغییرات و تاریخچه به‌روزرسانی‌ها */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold flex items-center gap-2 text-foreground">
              <Sparkles className="size-4 text-amber-500" />
              توضیحات و گزارش تغییرات آخرین نسخه‌ها
            </h4>

            <div className="space-y-2.5 text-xs text-muted-foreground">
              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
                <div className="flex items-center justify-between font-bold text-foreground">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-primary" />
                    نسخه {APP_VERSION} — معماری کلاینت-سرور LAN با Express و پایگاه‌داده SQLite
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">آخرین نسخه</span>
                </div>
                <p className="pt-1 text-muted-foreground leading-relaxed">
                  • انتقال کامل داده‌ها از حافظه محلی مرورگر به سرور مرکزی Express و دیتابیس SQLite
                  (node:sqlite) جهت اشتراک‌گذاری هم‌زمان روی شبکه LAN.
                  <br />
                  • پشتیبانی از مسیر استقرار قابل تنظیم (BASE_PATH=/ptw) و اجرای دائمی روی ویندوز
                  سرور با PM2.
                  <br />• بهینه‌سازی فرم‌های پرسنل، بایگانی، LOTO و حذف وابستگی‌های دسکتاپ اضافه.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
                <div className="flex items-center justify-between font-semibold text-foreground">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                    نسخه v1.3.3 — بهبود بوم امضای دیجیتال و پایداری پیش‌نمایش و چاپ پرمیت
                  </span>
                </div>
                <p className="pt-1 text-muted-foreground leading-relaxed">
                  • رفع اشکالات بوم امضا و هماهنگی لحظه‌ای رنگ جوهر خودنویس دیجیتال (سرمه‌ای، آبی،
                  مشکی، سبز).
                  <br />
                  • بهبود پایداری پیش‌نمایش و چاپ A4 پرمیت‌ها و مقادیر Fallback برای برچسب وضعیت‌ها.
                  <br />• بهینه‌سازی تایپ‌ها و اعتبارسنجی‌ها.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
                <div className="flex items-center justify-between font-semibold text-foreground">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                    نسخه v1.3.2 — بهینه‌سازی ساختار تنظیمات و تب‌بندی ماژولار
                  </span>
                </div>
                <p className="pt-1 text-muted-foreground leading-relaxed">
                  • تفکیک صفحه تنظیمات به ۶ تب ساختاریافته (سازمان، پرسنل، امنیت ورود، گردش کار،
                  اتصالات، همگام‌سازی و بایگانی).
                  <br />• بهینه‌سازی کارت‌های پرسنل با استفاده از React.memo، صفحه‌بندی هوشمند و
                  جستجوی لحظه‌ای.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
                <div className="flex items-center justify-between font-semibold text-foreground">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                    نسخه v1.3.1 — گیت احراز هویت سازمانی، ورود بیومتریک و وب‌کم و بهینه‌سازی بایگانی
                  </span>
                </div>
                <p className="pt-1 text-muted-foreground leading-relaxed">
                  • افزودن گیت امنیتی احراز هویت قبل از ورود به برنامه با کد پرسنلی و کد ملی.
                  <br />
                  • پشتیبانی از ورود امن با اثر انگشت و تشخیص چهره از طریق وب‌کم.
                  <br />
                  • تفکیک و کنترل دسترسی نفرات متقاضی پرمیت و مسئولین دارای حق امضا.
                  <br />• قابلیت دریافت قالب نمونه اکسل و بارگذاری/خروجی گروهی فهرست پرسنل.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
                <div className="flex items-center justify-between font-semibold text-foreground">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                    نسخه v1.3.0 — یکپارچه‌سازی کامل با n8n و سامانه پیامکی sms.ir
                  </span>
                </div>
                <p className="pt-1 text-muted-foreground leading-relaxed">
                  • تولید خودکار و داینامیک ورک‌فلوهای n8n متناسب با تعداد مراحل تایید، LOTO و
                  نقش‌ها با قابلیت خروجی JSON، دانلود مستقیم و ارسال REST API.
                  <br />• پشتیبانی از وب‌سرویس پیامکی sms.ir جهت ارسال نوبت امضا و کد OTP.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
                <div className="flex items-center justify-between font-semibold text-foreground">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                    نسخه v1.2.5 — حل مشکل صفحه سفید (White Screen)
                  </span>
                </div>
                <p className="pt-1 text-muted-foreground leading-relaxed">
                  • رفع مشکل عدم نمایش محتوا بعد از نصب در اپلیکیشن اندروید و ویندوز.
                  <br />• پیکربندی مسیریابی Hash Router و لودرهای محلی فایل‌های استاتیک جهت اجرای
                  ۱۰۰٪ آفلاین.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
                <div className="flex items-center justify-between font-semibold text-foreground">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="size-3.5 text-blue-600" />
                    نسخه v1.2.0 — امضای دیجیتال و پلمپ امنیتی
                  </span>
                </div>
                <p className="pt-1 text-muted-foreground leading-relaxed">
                  • پشتیبانی از کد PIN، امضای دیجیتال لمسی و پلمپ امنیتی با هش SHA-256 جهت جلوگیری
                  از دستکاری مجوزهای صادره.
                </p>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="sm:justify-between border-t border-border pt-3">
          <div className="text-[11px] text-muted-foreground flex items-center gap-1">
            <ShieldCheck className="size-3.5 text-emerald-600" />
            واحد ایمنی، بهداشت و محیط زیست (HSE)
          </div>
          <Button variant="outline" onClick={onClose} size="sm">
            بستن
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
