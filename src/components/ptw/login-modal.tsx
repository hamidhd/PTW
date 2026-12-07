import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  LogIn,
  UserCheck,
  KeyRound,
  ShieldAlert,
  User,
  Sparkles,
  CheckCircle2,
  Lock,
  Fingerprint,
  ScanFace,
  CreditCard,
  Camera,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePtwDb } from "@/lib/ptw/use-ptw";
import { FaceScannerModal } from "./face-scanner-modal";
import {
  registerBiometricCredential,
  authenticateWithBiometrics,
  isBiometricsSupported,
} from "@/lib/ptw/biometrics";
import type { Person, CurrentUser } from "@/lib/ptw/types";

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
}

export function LoginModal({ open, onClose }: LoginModalProps) {
  const { db, updateSettings, setCurrentUser } = usePtwDb();
  const people = Array.isArray(db?.settings?.people) ? db.settings.people : [];
  const currentUser = db?.settings?.currentUser;

  const [activeTab, setActiveTab] = useState<"personnel" | "credentials" | "biometrics">(
    "personnel",
  );

  // فرم ورود با کد پرسنلی و کد ملی
  const [personnelCode, setPersonnelCode] = useState("");
  const [nationalId, setNationalId] = useState("");

  // فرم ورود با نام کاربری و رمز
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  // مودال اسکن چهره
  const [faceModalOpen, setFaceModalOpen] = useState(false);
  const [faceModalMode, setFaceModalMode] = useState<"login" | "enroll">("login");
  const [personToEnroll, setPersonToEnroll] = useState<Person | undefined>(undefined);

  const [biometricsAvailable, setBiometricsAvailable] = useState(false);

  useEffect(() => {
    isBiometricsSupported().then((sup) => setBiometricsAvailable(sup));
  }, []);

  const handleLoginByPersonnel = (e: React.FormEvent) => {
    e.preventDefault();
    const code = personnelCode.trim();
    const nid = nationalId.trim();

    if (!code) return toast.error("لطفاً کد پرسنلی را وارد نمایید");
    if (!nid) return toast.error("لطفاً کد ملی را وارد نمایید");

    const matched = people.find((p) => {
      const cMatch = p.personnelCode && p.personnelCode.trim() === code;
      const nMatch = p.nationalId && p.nationalId.trim() === nid;
      return cMatch && nMatch;
    });

    if (matched) {
      applyUserSession(matched, "personnel_code");
    } else {
      toast.error("کد پرسنلی و کد ملی مطابقت ندارند یا در سیستم تعریف نشده‌اند.");
    }
  };

  const handleLoginByCredentials = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!username.trim()) return toast.error("لطفا نام کاربری یا کد پرسنلی را وارد نمایید");

    const matched = people.find(
      (p) =>
        (p.username && p.username.trim().toLowerCase() === username.trim().toLowerCase()) ||
        p.name.trim().toLowerCase() === username.trim().toLowerCase() ||
        (p.personnelCode && p.personnelCode.trim() === username.trim()),
    );

    if (matched) {
      if (matched.password && matched.password.trim() !== password.trim()) {
        return toast.error("کلمه عبور وارد شده نادرست است!");
      }
      applyUserSession(matched, "credentials");
    } else {
      if (!password.trim()) {
        return toast.error("لطفاً کلمه عبور را وارد نمایید");
      }
      applyUserSession(
        {
          name: username.trim(),
          position: "کاربر عمومی",
          username: username.trim(),
          roleType: "requester",
          canRequestPermit: true,
          canSign: false,
        },
        "credentials",
      );
    }
  };

  const handleSelectPerson = (p: Person) => {
    setUsername(p.username || p.personnelCode || p.name);
    setPassword("");
    setPersonnelCode(p.personnelCode || "");
    setNationalId(p.nationalId || "");
    toast.info(`حساب «${p.name}» (${p.position}) انتخاب شد.`);
  };

  const handleBiometricLogin = async () => {
    try {
      const res = await authenticateWithBiometrics(people);
      if (res.success && res.person) {
        toast.success(`ورود بیومتریک اثر انگشت موفق بود.`);
        applyUserSession(res.person, "biometric");
      } else {
        toast.error(res.error || "خطا در احراز هویت با اثر انگشت");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      toast.error("خطا در ارتباط با حسگر بیومتریک: " + msg);
    }
  };

  const handleEnrollBiometricsForCurrent = async () => {
    const currentPerson = people.find(
      (p) => p.name === currentUser?.name || p.id === currentUser?.id,
    );
    if (!currentPerson) {
      return toast.error("ابتدا باید وارد حساب کاربری خود شوید");
    }

    try {
      const res = await registerBiometricCredential(currentPerson);
      if (res.success && res.credentialId) {
        const updatedPeople = people.map((p) =>
          p.id === currentPerson.id
            ? {
                ...p,
                biometricKeyId: res.credentialId,
                biometricEnrolledAt: new Date().toISOString(),
              }
            : p,
        );
        updateSettings({
          ...db.settings,
          people: updatedPeople,
        });
        toast.success(`اثر انگشت با موفقیت برای «${currentPerson.name}» فعال شد.`);
      } else {
        toast.error(res.error || "خطا در فعال‌سازی اثر انگشت");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      toast.error("خطا: " + msg);
    }
  };

  const handleOpenFaceEnroll = () => {
    const currentPerson =
      people.find((p) => p.name === currentUser?.name || p.id === currentUser?.id) || people[0];
    setPersonToEnroll(currentPerson);
    setFaceModalMode("enroll");
    setFaceModalOpen(true);
  };

  const handleFaceEnrollSuccess = (template: string) => {
    if (!personToEnroll) return;
    const updatedPeople = people.map((p) =>
      p.id === personToEnroll.id || p.name === personToEnroll.name
        ? { ...p, faceTemplate: template, faceEnrolledAt: new Date().toISOString() }
        : p,
    );
    updateSettings({
      ...db.settings,
      people: updatedPeople,
    });
  };

  const handleLogout = () => {
    const guestUser: CurrentUser = {
      name: "کاربر مهمان / بدون ورود",
      position: "فاقد حق امضا",
      username: "guest",
      phone: "",
      isLoggedIn: false,
      canRequestPermit: false,
      canSign: false,
    };

    setCurrentUser(guestUser);

    toast.warning("از حساب کاربری خارج شدید. ورود به سیستم الزامی است.");
    setUsername("");
    setPassword("");
    setPersonnelCode("");
    setNationalId("");
    onClose();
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

    const nextCurrentUser: CurrentUser = {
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

    setCurrentUser(nextCurrentUser);

    toast.success(`با موفقیت به عنوان «${person.name}» (${person.position}) وارد شدید.`);
    setUsername("");
    setPassword("");
    setPersonnelCode("");
    setNationalId("");
    onClose();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
        <DialogContent className="max-w-lg dir-rtl text-right">
          <DialogHeader className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="rounded-full bg-primary/10 p-2.5 text-primary">
                <LogIn className="size-6" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  احراز هویت و تغییر کاربر جاری
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  ورود متقاضیان و تاییدکنندگان با کد پرسنلی، کد ملی، اثر انگشت یا تشخیص چهره
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "personnel" | "credentials" | "biometrics")}
            className="w-full"
          >
            <TabsList className="grid grid-cols-3 w-full">
              <TabsTrigger value="personnel" className="text-xs font-semibold">
                کد پرسنلی و ملی
              </TabsTrigger>
              <TabsTrigger value="credentials" className="text-xs font-semibold">
                نام کاربری و رمز
              </TabsTrigger>
              <TabsTrigger value="biometrics" className="text-xs font-semibold">
                بیومتریک و چهره
              </TabsTrigger>
            </TabsList>

            {/* ورود با کد پرسنلی و ملی */}
            <TabsContent value="personnel" className="space-y-3 py-2">
              <form onSubmit={handleLoginByPersonnel} className="space-y-3">
                <div>
                  <Label className="text-xs font-semibold flex items-center gap-1">
                    <CreditCard className="size-3.5 text-primary" />
                    کد پرسنلی
                  </Label>
                  <Input
                    value={personnelCode}
                    onChange={(e) => setPersonnelCode(e.target.value)}
                    placeholder="مثال: 1001"
                    className="mt-1 font-mono dir-ltr text-right"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold flex items-center gap-1">
                    <User className="size-3.5 text-primary" />
                    کد ملی
                  </Label>
                  <Input
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    placeholder="مثال: 0012345671"
                    maxLength={10}
                    className="mt-1 font-mono dir-ltr text-right"
                  />
                </div>
                <Button type="submit" className="w-full font-bold gap-2">
                  <LogIn className="size-4" />
                  ورود با کد پرسنلی و ملی
                </Button>
              </form>
            </TabsContent>

            {/* ورود با نام کاربری و کلمه عبور */}
            <TabsContent value="credentials" className="space-y-3 py-2">
              <form onSubmit={handleLoginByCredentials} className="space-y-3">
                <div>
                  <Label className="text-xs font-semibold flex items-center gap-1">
                    <User className="size-3.5 text-primary" />
                    نام کاربری یا نام مسئول
                  </Label>
                  <Input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="مثلاً: hse_user یا مهندس احمدی"
                    className="mt-1 font-sans"
                  />
                </div>

                <div>
                  <Label className="text-xs font-semibold flex items-center gap-1">
                    <Lock className="size-3.5 text-primary" />
                    کلمه عبور ورود
                  </Label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="کلمه عبور (پیش‌فرض: 123)"
                    className="mt-1 font-mono"
                  />
                </div>

                <Button type="submit" className="w-full font-bold gap-2">
                  <LogIn className="size-4" />
                  ورود به سیستم
                </Button>
              </form>
            </TabsContent>

            {/* بیومتریک و وب‌کم */}
            <TabsContent value="biometrics" className="space-y-3 py-2">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBiometricLogin}
                  className="h-16 flex flex-col items-center justify-center gap-1 text-xs font-bold"
                >
                  <Fingerprint className="size-5 text-emerald-500" />
                  <span>ورود با اثر انگشت</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setFaceModalMode("login");
                    setFaceModalOpen(true);
                  }}
                  className="h-16 flex flex-col items-center justify-center gap-1 text-xs font-bold"
                >
                  <ScanFace className="size-5 text-cyan-500" />
                  <span>ورود با تشخیص چهره</span>
                </Button>
              </div>

              {currentUser?.isLoggedIn && (
                <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-1">
                    <Sparkles className="size-3.5 text-amber-500" />
                    تنظیمات بیومتریک کاربر جاری ({currentUser.name}):
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleEnrollBiometricsForCurrent}
                      className="text-xs gap-1.5"
                    >
                      <Fingerprint className="size-3.5 text-emerald-600" />
                      ثبت اثر انگشت من
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleOpenFaceEnroll}
                      className="text-xs gap-1.5"
                    >
                      <Camera className="size-3.5 text-cyan-600" />
                      اسکن و ثبت چهره من
                    </Button>
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>

          {/* لیست میانبر مسئولین مجاز */}
          {people.length > 0 && (
            <div className="border-t border-border pt-3 space-y-2">
              <span className="text-xs font-semibold text-muted-foreground flex items-center justify-between">
                <span>فهرست پرسنل و صاحبان امضا:</span>
                <span className="text-[10px] text-primary font-mono">{people.length} نفر</span>
              </span>
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {people.map((p, idx) => {
                  const isCurrent = currentUser?.name === p.name || currentUser?.id === p.id;
                  const hasSign = p.canSign ?? true;
                  const hasReq = p.canRequestPermit ?? true;

                  return (
                    <button
                      key={p.id || idx}
                      type="button"
                      onClick={() => handleSelectPerson(p)}
                      className={`w-full flex items-center justify-between rounded-md border p-2 text-xs transition-all text-right ${
                        isCurrent
                          ? "border-primary bg-primary/10 font-bold"
                          : "border-border hover:bg-muted"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck
                          className={`size-4 ${isCurrent ? "text-primary" : "text-muted-foreground"}`}
                        />
                        <div>
                          <div className="font-semibold text-foreground">{p.name}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {p.position} | پرسنلی: {p.personnelCode || "—"}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {hasSign && (
                          <Badge
                            variant="outline"
                            className="text-[9px] px-1 py-0 border-emerald-500/50 text-emerald-600"
                          >
                            امضا
                          </Badge>
                        )}
                        {hasReq && (
                          <Badge
                            variant="outline"
                            className="text-[9px] px-1 py-0 border-blue-500/50 text-blue-600"
                          >
                            درخواست
                          </Badge>
                        )}
                        {isCurrent && (
                          <Badge variant="default" className="text-[9px]">
                            جاری
                          </Badge>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <DialogFooter className="flex items-center justify-between border-t pt-3">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleLogout}
              className="text-xs"
            >
              خروج از حساب
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              بستن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FaceScannerModal
        open={faceModalOpen}
        onClose={() => setFaceModalOpen(false)}
        mode={faceModalMode}
        personToEnroll={personToEnroll}
        peopleList={people}
        onLoginSuccess={(person) => applyUserSession(person, "face")}
        onEnrollSuccess={handleFaceEnrollSuccess}
      />
    </>
  );
}
