import { useState, useRef, useEffect, useCallback } from "react";
import { toast } from "sonner";
import {
  Camera,
  ScanFace,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sparkles,
  UserCheck,
  ShieldCheck,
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
import { extractFaceTemplateFromVideo, matchLiveFaceToPeople } from "@/lib/ptw/face-auth";
import type { Person } from "@/lib/ptw/types";

interface FaceScannerModalProps {
  open: boolean;
  onClose: () => void;
  mode: "login" | "enroll";
  personToEnroll?: Person;
  peopleList: Person[];
  onLoginSuccess?: (person: Person) => void;
  onEnrollSuccess?: (template: string) => void;
}

export function FaceScannerModal({
  open,
  onClose,
  mode,
  personToEnroll,
  peopleList,
  onLoginSuccess,
  onEnrollSuccess,
}: FaceScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detectedMatch, setDetectedMatch] = useState<{
    person: Person;
    confidence: number;
  } | null>(null);
  const [scanProgress, setScanProgress] = useState(0);

  // متوقف‌سازی وب‌کم
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setScanning(false);
  }, []);

  // راه‌اندازی وب‌کم
  const startCamera = useCallback(async () => {
    setCameraError(null);
    setDetectedMatch(null);
    setScanProgress(0);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("مرورگر شما از دسترسی به دوربین و وب‌کم پشتیبانی نمی‌کند.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user",
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setCameraActive(true);
      setScanning(true);
    } catch (err: unknown) {
      console.error("Camera access error:", err);
      const isErr = err instanceof Error;
      const errName = isErr ? err.name : "";
      if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
        setCameraError(
          "دسترسی به دوربین توسط کاربر مسدود شده است. لطفاً اجازه دسترسی به وب‌کم را تایید فرمایید.",
        );
      } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
        setCameraError("هیچ وب‌کم یا دوربینی متصل به سیستم یافت نشد.");
      } else {
        const msg = isErr ? err.message : "خطای ناشناخته";
        setCameraError("خطا در راه‌اندازی دوربین: " + msg);
      }
    }
  }, []);

  useEffect(() => {
    if (open) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [open, startCamera, stopCamera]);

  // حلقه اسکن و تشخیص خودکار چهره
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (open && cameraActive && scanning) {
      interval = setInterval(() => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;

        const template = extractFaceTemplateFromVideo(videoRef.current);
        if (!template) return;

        if (mode === "enroll") {
          // در حالت ثبت، نوار پیشرفت پر می‌شود
          setScanProgress((prev) => {
            const next = prev + 25;
            if (next >= 100) {
              setScanning(false);
              onEnrollSuccess?.(template);
              toast.success(
                `چهره «${personToEnroll?.name || "کاربر"}» با موفقیت در سامانه ثبت شد.`,
              );
              stopCamera();
              onClose();
              return 100;
            }
            return next;
          });
        } else if (mode === "login") {
          // در حالت ورود، تطبیق چهره انجام می‌گردد
          const match = matchLiveFaceToPeople(template, peopleList, 65);
          if (match.matched && match.person) {
            setScanProgress(100);
            setDetectedMatch({ person: match.person, confidence: match.confidence });
            setScanning(false);

            toast.success(
              `تشخیص چهره موفق! خوش آمدید «${match.person.name}» (دقت: ${match.confidence}%)`,
            );
            setTimeout(() => {
              stopCamera();
              onClose();
              onLoginSuccess?.(match.person!);
            }, 900);
          } else {
            setScanProgress((p) => (p >= 80 ? 20 : p + 20));
          }
        }
      }, 500);
    }
    return () => clearInterval(interval);
  }, [
    open,
    cameraActive,
    scanning,
    mode,
    peopleList,
    personToEnroll,
    onEnrollSuccess,
    onLoginSuccess,
    stopCamera,
    onClose,
  ]);

  const handleManualCapture = () => {
    if (!videoRef.current) return;
    const template = extractFaceTemplateFromVideo(videoRef.current);
    if (!template) {
      toast.error(
        "امکان استخراج چهره از کادر دوربین فراهم نشد. لطفاً در برابر نور مناسب قرار بگیرید.",
      );
      return;
    }

    if (mode === "enroll") {
      onEnrollSuccess?.(template);
      toast.success(`چهره «${personToEnroll?.name || "کاربر"}» با موفقیت ثبت شد.`);
      stopCamera();
      onClose();
    } else {
      const match = matchLiveFaceToPeople(template, peopleList, 60);
      if (match.matched && match.person) {
        toast.success(`تشخیص چهره موفق: ${match.person.name}`);
        stopCamera();
        onClose();
        onLoginSuccess?.(match.person);
      } else {
        toast.error(
          "چهره شما با هیچ‌یک از پرسنل ثبت‌شده مطابقت ندارد. از کد پرسنلی یا کلمه عبور استفاده فرمایید.",
        );
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md dir-rtl text-right">
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="rounded-full bg-primary/10 p-2 text-primary">
              <ScanFace className="size-6" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                {mode === "enroll"
                  ? `ثبت اثر چهره وب‌کم — ${personToEnroll?.name || "پرسنل"}`
                  : "احراز هویت بیومتریک و ورود با تشخیص چهره (Face ID)"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {mode === "enroll"
                  ? "لطفاً سر خود را مستقیماً روبروی وب‌کم قرار داده و در کادر نگاه دارید."
                  : "نگاه کردن به وب‌کم جهت شناسایی هویت، تطبیق با پایگاه داده و ورود امن به PTW"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="py-2 space-y-3">
          {/* کادر اسکن ویدیو وب‌کم */}
          <div className="relative mx-auto aspect-video w-full max-w-[340px] overflow-hidden rounded-xl border-2 border-primary/40 bg-black shadow-inner">
            {cameraActive && (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover scale-x-[-1]"
              />
            )}

            {/* نشانگرها و افکت اسکن چهره */}
            {cameraActive && scanning && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                {/* قاب بیومتریک چهره */}
                <div className="relative size-36 rounded-full border-2 border-dashed border-primary/80 animate-pulse flex items-center justify-center">
                  <div className="size-32 rounded-full border border-primary/40" />
                  <div className="absolute -top-3 rounded bg-primary/80 px-2 py-0.5 text-[9px] font-mono text-primary-foreground">
                    اسکن چهره… {scanProgress}%
                  </div>
                </div>

                {/* خط اسکن نوری */}
                <div className="absolute inset-x-8 top-1/4 h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent animate-bounce opacity-80 shadow-[0_0_8px_#22d3ee]" />
              </div>
            )}

            {/* نتیجه تایید شده */}
            {detectedMatch && (
              <div className="absolute inset-0 bg-background/85 backdrop-blur-xs flex flex-col items-center justify-center text-center p-3 animate-fade-in">
                <div className="rounded-full bg-emerald-500/20 p-2.5 text-emerald-500 mb-2">
                  <CheckCircle2 className="size-8" />
                </div>
                <div className="font-bold text-sm text-foreground">{detectedMatch.person.name}</div>
                <div className="text-xs text-muted-foreground">{detectedMatch.person.position}</div>
                <Badge
                  variant="outline"
                  className="mt-2 border-emerald-500 text-emerald-600 bg-emerald-500/10 text-xs"
                >
                  تطبیق موفق ({detectedMatch.confidence}%)
                </Badge>
              </div>
            )}

            {/* پیام خطا در صورت عدم دسترسی */}
            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-card">
                <AlertCircle className="size-8 text-destructive mb-2" />
                <p className="text-xs font-semibold text-destructive">{cameraError}</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={startCamera}
                  className="mt-3 gap-1 text-xs"
                >
                  <RefreshCw className="size-3.5" />
                  تلاش مجدد دوربین
                </Button>
              </div>
            )}
          </div>

          {/* توضیحات راهنما */}
          <div className="rounded-md border border-border bg-muted/40 p-2.5 text-[11px] text-muted-foreground flex items-start gap-2">
            <ShieldCheck className="size-4 text-primary shrink-0 mt-0.5" />
            <div>
              <span>
                الگوریتم بیومتریک چهره به صورت محلی در ویندوز/مرورگر شما پردازش می‌شود و هیچ تصویر
                خامی به سرور ارسال نمی‌گردد.
              </span>
            </div>
          </div>
        </div>

        <DialogFooter className="flex items-center justify-between border-t pt-3 gap-2">
          {cameraActive && !detectedMatch && (
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handleManualCapture}
              className="gap-1.5 text-xs font-bold"
            >
              <Camera className="size-3.5" />
              {mode === "enroll" ? "عکسبرداری و ثبت چهره" : "تطبیق فوری"}
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">
            بستن و استفاده از رمز
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
