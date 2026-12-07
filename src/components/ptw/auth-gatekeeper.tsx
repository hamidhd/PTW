import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  LogIn,
  ShieldCheck,
  Fingerprint,
  ScanFace,
  Lock,
  User,
  CreditCard,
  Building2,
  HardHat,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Eye,
  EyeOff,
  UserCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePtwDb } from "@/lib/ptw/use-ptw";
import { FaceScannerModal } from "./face-scanner-modal";
import { authenticateWithBiometrics, isBiometricsSupported } from "@/lib/ptw/biometrics";
import { APP_VERSION } from "@/lib/ptw/defaults";
import type { Person, CurrentUser } from "@/lib/ptw/types";

interface AuthGatekeeperProps {
  onAuthenticated?: (user: CurrentUser) => void;
}

export function AuthGatekeeper({ onAuthenticated }: AuthGatekeeperProps) {
  const { db, setCurrentUser } = usePtwDb();
  const people = Array.isArray(db?.settings?.people) ? db.settings.people : [];

  const [activeTab, setActiveTab] = useState<"personnel" | "credentials" | "quick">("personnel");

  // فرم ورود با کد پرسنلی و کد ملی
  const [personnelCode, setPersonnelCode] = useState("");
  const [nationalId, setNationalId] = useState("");

  // فرم ورود با نام کاربری و کلمه عبور
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // وضعیت وب‌کم و اثر انگشت
  const [faceModalOpen, setFaceModalOpen] = useState(false);
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);
  const [isBiometricLoading, setIsBiometricLoading] = useState(false);

  useEffect(() => {
    isBiometricsSupported().then((supported) => {
      setBiometricsAvailable(supported);
    });
  }, []);

  const handleLoginByPersonnel = (e: React.FormEvent) => {
    e.preventDefault();
    const code = personnelCode.trim();
    const nid = nationalId.trim();

    if (!code) {
      toast.error("لطفاً کد پرسنلی خود را وارد فرمایید");
      return;
    }
    if (!nid) {
      toast.error("لطفاً کد ملی خود را وارد فرمایید");
      return;
    }

    // جستجوی پرسنل با کد پرسنلی و کد ملی
    const matched = people.find((p) => {
      const matchCode = p.personnelCode && p.personnelCode.trim() === code;
      const matchNid = p.nationalId && p.nationalId.trim() === nid;
      return matchCode && matchNid;
    });

    if (matched) {
      applyUserSession(matched, "personnel_code");
    } else {
      // بررسی آیا فقط یکی از کدها اشتباه است
      const codeFound = people.find((p) => p.personnelCode && p.personnelCode.trim() === code);
      if (codeFound) {
        toast.error("کد ملی وارد شده با کد پرسنلی مطابقت ندارد!");
      } else {
        toast.error(
          "پرسنلی با این کد پرسنلی و کد ملی در سیستم یافت نشد. به مدیر سیستم اطلاع دهید.",
        );
      }
    }
  };

  const handleLoginByCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    const u = username.trim().toLowerCase();
    const p = password.trim();

    if (!u) {
      toast.error("لطفاً نام کاربری را وارد نمایید");
      return;
    }

    const matched = people.find(
      (person) =>
        (person.username && person.username.trim().toLowerCase() === u) ||
        person.name.trim().toLowerCase() === u ||
        (person.personnelCode && person.personnelCode.trim() === u),
    );

    if (matched) {
      if (matched.password && matched.password.trim() !== p) {
        toast.error("کلمه عبور نادرست است!");
        return;
      }
      applyUserSession(matched, "credentials");
    } else {
      // اگر کاربر پیدا نشد
      if (!p) {
        toast.error("لطفاً کلمه عبور را وارد فرمایید");
        return;
      }
      // ورود عمومی
      applyUserSession(
        {
          name: username.trim(),
          position: "پرسنل سایت",
          username: username.trim(),
          roleType: "requester",
          canRequestPermit: true,
          canSign: false,
        },
        "credentials",
      );
    }
  };

  const handleBiometricLogin = async () => {
    setIsBiometricLoading(true);
    try {
      const res = await authenticateWithBiometrics(people);
      if (res.success && res.person) {
        toast.success(`احراز هویت بیومتریک اثر انگشت موفقیت‌آمیز بود.`);
        applyUserSession(res.person, "biometric");
      } else {
        toast.error(res.error || "خطا در احراز هویت با اثر انگشت");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطای ناشناخته";
      toast.error("خطا در ارتباط با حسگر بیومتریک: " + msg);
    } finally {
      setIsBiometricLoading(false);
    }
  };

  const handleFaceLoginSuccess = (person: Person) => {
    applyUserSession(person, "face");
  };

  const handleSelectQuickPerson = (person: Person) => {
    applyUserSession(person, "quick");
  };

  const applyUserSession = (
    person: Person,
    loginMethod: "credentials" | "personnel_code" | "biometric" | "face" | "quick",
  ) => {
    const roleType =
      person.roleType ||
      (person.canSign ? (person.canRequestPermit ? "both" : "approver") : "requester");
    const canRequestPermit =
      person.canRequestPermit ??
      (roleType === "requester" || roleType === "both" || roleType === "admin");
    const canSign =
      person.canSign ?? (roleType === "approver" || roleType === "both" || roleType === "admin");

    const sessionUser: CurrentUser = {
      id: person.id,
      name: person.name,
      position: person.position,
      personnelCode: person.personnelCode,
      nationalId: person.nationalId,
      username: person.username || person.name,
      phone: person.phone,
      roleType,
      canRequestPermit,
      canSign,
      signatureRole: person.signatureRole || person.position,
      isLoggedIn: true,
      loginMethod,
      loggedInAt: new Date().toISOString(),
    };

    setCurrentUser(sessionUser);

    const roleFa = canSign
      ? canRequestPermit
        ? "دارای حق درخواست و تایید امضا"
        : "دارای حق تایید و امضای مجاز"
      : "متقاضی ثبت پرمیت";

    toast.success(`خوش آمدید «${person.name}» (${person.position}) — [${roleFa}]`);
    onAuthenticated?.(sessionUser);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 flex flex-col justify-center items-center p-4 sm:p-6 text-foreground dir-rtl">
      {/* سربرگ برند سامانه */}
      <div className="text-center mb-6 max-w-lg space-y-2 animate-fade-in">
        <div className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30 mb-2 ring-4 ring-primary/20">
          <HardHat className="size-8" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center justify-center gap-2">
          سامانه جامع مجوز کار — PTW
        </h1>
        <p className="text-sm text-slate-300">
          {db?.settings?.companyName || "واحد ایمنی و بهداشت حرفه‌ای (HSE)"}
        </p>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-800/80 px-3 py-1 text-xs text-amber-400 border border-slate-700 shadow-xs">
          <ShieldCheck className="size-3.5" />
          <span>درگاه ورود امن و احراز هویت مسئولین و صاحبان امضا</span>
        </div>
      </div>

      {/* کارت اصلی ورود */}
      <Card className="w-full max-w-lg border-slate-700 bg-slate-900/90 text-slate-100 shadow-2xl backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-slate-800 pb-4 bg-slate-900/50">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
              <LogIn className="size-5 text-primary" />
              ورود به حساب کاربری
            </CardTitle>
            <Badge
              variant="outline"
              className="border-primary/40 text-primary bg-primary/10 text-xs"
            >
              کنترل دسترسی
            </Badge>
          </div>
          <CardDescription className="text-xs text-slate-400">
            جهت دسترسی به پرمیت‌ها و اعمال امضاهای مجاز، مشخصات سازمانی خود را وارد فرمایید.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-5 space-y-5">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "personnel" | "credentials" | "quick")}
            className="w-full"
          >
            <TabsList className="grid grid-cols-3 bg-slate-800/80 p-1 border border-slate-700/60 rounded-xl">
              <TabsTrigger
                value="personnel"
                className="text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-bold"
              >
                کد پرسنلی و ملی
              </TabsTrigger>
              <TabsTrigger
                value="credentials"
                className="text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-bold"
              >
                نام کاربری و رمز
              </TabsTrigger>
              <TabsTrigger
                value="quick"
                className="text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-bold"
              >
                مسئولین سامانه
              </TabsTrigger>
            </TabsList>

            {/* ۱. ورود با کد پرسنلی و کد ملی */}
            <TabsContent value="personnel" className="mt-4 space-y-4">
              <form onSubmit={handleLoginByPersonnel} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <CreditCard className="size-3.5 text-primary" />
                    کد پرسنلی سازمانی *
                  </Label>
                  <Input
                    value={personnelCode}
                    onChange={(e) => setPersonnelCode(e.target.value)}
                    placeholder="مثال: 1001"
                    maxLength={20}
                    className="bg-slate-800/70 border-slate-700 text-white font-mono dir-ltr text-right focus-visible:ring-primary placeholder:text-slate-500"
                    autoFocus
                  />
                  <span className="text-[10px] text-slate-400">
                    کد پرسنلی ثبت‌شده در پرونده پرسنلی شما
                  </span>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <User className="size-3.5 text-primary" />
                    کد ملی (۱۰ رقمی) *
                  </Label>
                  <Input
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    placeholder="مثال: 0012345671"
                    maxLength={10}
                    className="bg-slate-800/70 border-slate-700 text-white font-mono dir-ltr text-right focus-visible:ring-primary placeholder:text-slate-500"
                  />
                  <span className="text-[10px] text-slate-400">
                    کد ملی ده رقمی جهت احراز هویت دقیق صاحب امضا
                  </span>
                </div>

                <Button
                  type="submit"
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-md shadow-primary/25 h-10 mt-2 gap-2"
                >
                  <LogIn className="size-4" />
                  احراز هویت و ورود به برنامه
                </Button>
              </form>
            </TabsContent>

            {/* ۲. ورود با نام کاربری و کلمه عبور */}
            <TabsContent value="credentials" className="mt-4 space-y-4">
              <form onSubmit={handleLoginByCredentials} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <User className="size-3.5 text-primary" />
                    نام کاربری یا کد پرسنلی *
                  </Label>
                  <Input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="مثلاً: hse_user یا 1001"
                    className="bg-slate-800/70 border-slate-700 text-white font-sans focus-visible:ring-primary placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <Lock className="size-3.5 text-primary" />
                    کلمه عبور *
                  </Label>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="کلمه عبور (پیش‌فرض: 123)"
                      className="bg-slate-800/70 border-slate-700 text-white font-mono focus-visible:ring-primary placeholder:text-slate-500 pl-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-md shadow-primary/25 h-10 mt-2 gap-2"
                >
                  <LogIn className="size-4" />
                  ورود با نام کاربری و رمز
                </Button>
              </form>
            </TabsContent>

            {/* ۳. لیست سریع مسئولین تعریف‌شده */}
            <TabsContent value="quick" className="mt-4 space-y-3">
              <div className="text-xs text-slate-400 flex items-center justify-between">
                <span>انتخاب مستقیم حساب کاربری پرسنل مجاز:</span>
                <span className="text-[10px] text-amber-400">نمایش مشخصات و حق امضا</span>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                {people.map((p, idx) => {
                  const hasSign = p.canSign ?? true;
                  const hasReq = p.canRequestPermit ?? true;

                  return (
                    <button
                      key={p.id || idx}
                      type="button"
                      onClick={() => handleSelectQuickPerson(p)}
                      className="w-full flex items-center justify-between rounded-xl border border-slate-700/80 bg-slate-800/60 p-2.5 text-xs transition-all text-right hover:border-primary hover:bg-slate-800 hover:shadow-md group"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="size-8 rounded-lg bg-slate-700/80 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                          <UserCheck className="size-4" />
                        </div>
                        <div>
                          <div className="font-bold text-white group-hover:text-primary transition-colors">
                            {p.name}
                          </div>
                          <div className="text-[10px] text-slate-400">{p.position}</div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-1 font-mono text-[10px] text-slate-300">
                          <span>کد: {p.personnelCode || "—"}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          {hasSign && (
                            <Badge className="text-[9px] px-1 py-0 bg-emerald-500/20 text-emerald-300 border-emerald-500/30">
                              صاحب امضا
                            </Badge>
                          )}
                          {hasReq && (
                            <Badge className="text-[9px] px-1 py-0 bg-blue-500/20 text-blue-300 border-blue-500/30">
                              ثبت پرمیت
                            </Badge>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </TabsContent>
          </Tabs>

          {/* بخش احراز هویت سریع بیومتریک و وب‌کم (Face Scan & Fingerprint) */}
          <div className="border-t border-slate-800 pt-4 space-y-3">
            <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-amber-400" />
                راه‌های ورود سریع بیومتریک:
              </span>
              <span className="text-[10px] text-slate-400">موبایل و ویندوز</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* اثر انگشت در نسخه موبایلی و سیستم‌های دارای سنسور */}
              <Button
                type="button"
                variant="outline"
                onClick={handleBiometricLogin}
                disabled={isBiometricLoading}
                className="h-14 flex flex-col items-center justify-center gap-1 border-slate-700 bg-slate-800/80 hover:bg-slate-700 hover:border-slate-600 text-slate-200"
              >
                <Fingerprint className="size-5 text-emerald-400" />
                <span className="text-[11px] font-bold">ورود با اثر انگشت</span>
              </Button>

              {/* تشخیص چهره از طریق وب‌کم در نسخه ویندوز و وب */}
              <Button
                type="button"
                variant="outline"
                onClick={() => setFaceModalOpen(true)}
                className="h-14 flex flex-col items-center justify-center gap-1 border-slate-700 bg-slate-800/80 hover:bg-slate-700 hover:border-slate-600 text-slate-200"
              >
                <ScanFace className="size-5 text-cyan-400" />
                <span className="text-[11px] font-bold">تشخیص چهره (وب‌کم)</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* مودال اسکنر تشخیص چهره وب‌کم */}
      <FaceScannerModal
        open={faceModalOpen}
        onClose={() => setFaceModalOpen(false)}
        mode="login"
        peopleList={people}
        onLoginSuccess={handleFaceLoginSuccess}
      />

      {/* پاورقی امنیتی */}
      <footer className="mt-8 text-center text-xs text-slate-500 space-y-1">
        <p>سیستم کنترل مجوزهای کار ایمنی (PTW / LOTO) — مطابق استانداردهای OSHA و HSE</p>
        <p className="text-[10px] text-slate-600">
          نسخه {APP_VERSION} — سرور شبکه داخلی LAN (Express + SQLite)
        </p>
      </footer>
    </div>
  );
}
