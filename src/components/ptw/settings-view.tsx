import React, { useEffect, useRef, useState, useMemo, useCallback, useDeferredValue } from "react";
import { toast } from "sonner";
import {
  Plus,
  Trash2,
  Save,
  Upload,
  Download,
  RefreshCw,
  ShieldCheck,
  Info,
  Workflow,
  Smartphone,
  Cpu,
  Zap,
  Building2,
  Users,
  Lock,
  Layers,
  Share2,
  Search,
  ChevronRight,
  ChevronLeft,
  ScanFace,
  Fingerprint,
  FileSpreadsheet,
  CreditCard,
  UserCheck,
  RotateCcw,
  Database,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { usePtwDb } from "@/lib/ptw/use-ptw";
import { PERMIT_TYPES, APP_VERSION, DEFAULT_SETTINGS } from "@/lib/ptw/defaults";
import { exportDb, importDbFromFile } from "@/lib/ptw/storage";
import { getWorkPermitsExportUrl } from "@/lib/api";
import { toJalaliDateTime, fa } from "@/lib/ptw/date";
import { uid } from "@/lib/ptw/workflow";
import {
  generatePersonnelTemplateCsv,
  exportPersonnelToCsv,
  parsePersonnelImportFile,
} from "@/lib/ptw/personnel-import";
import { registerBiometricCredential } from "@/lib/ptw/biometrics";
import type {
  Settings,
  WorkflowStep,
  MessengerChannel,
  Person,
  PersonnelRoleType,
} from "@/lib/ptw/types";

const LazyAboutModal = React.lazy(() =>
  import("@/components/ptw/about-modal").then((m) => ({ default: m.AboutModal })),
);
const LazyN8nIntegrationModal = React.lazy(() =>
  import("@/components/ptw/n8n-integration-modal").then((m) => ({
    default: m.N8nIntegrationModal,
  })),
);
const LazyFaceScannerModal = React.lazy(() =>
  import("@/components/ptw/face-scanner-modal").then((m) => ({ default: m.FaceScannerModal })),
);

interface PersonnelCardProps {
  person: Person;
  index: number;
  onUpdate: (id: string, patch: Partial<Person>) => void;
  onDelete: (id: string) => void;
  onEnrollFace: (person: Person, index: number) => void;
  onRegisterBio: (person: Person, index: number) => void;
}

const PersonnelCard = React.memo(function PersonnelCard({
  person,
  index,
  onUpdate,
  onDelete,
  onEnrollFace,
  onRegisterBio,
}: PersonnelCardProps) {
  const personId = person.id || `person_${index}`;
  const hasFace = Boolean(person.faceTemplate);
  const hasBio = Boolean(person.biometricKeyId);

  const [localCode, setLocalCode] = useState(person.personnelCode || "");
  const [localNid, setLocalNid] = useState(person.nationalId || "");
  const [localName, setLocalName] = useState(person.name || "");
  const [localPosition, setLocalPosition] = useState(person.position || "");
  const [localUsername, setLocalUsername] = useState(person.username || "");
  const [localPassword, setLocalPassword] = useState(person.password || "");
  const [localPhone, setLocalPhone] = useState(person.phone || person.messengerTarget || "");

  useEffect(() => {
    setLocalCode(person.personnelCode || "");
    setLocalNid(person.nationalId || "");
    setLocalName(person.name || "");
    setLocalPosition(person.position || "");
    setLocalUsername(person.username || "");
    setLocalPassword(person.password || "");
    setLocalPhone(person.phone || person.messengerTarget || "");
  }, [
    person.personnelCode,
    person.nationalId,
    person.name,
    person.position,
    person.username,
    person.password,
    person.phone,
    person.messengerTarget,
  ]);

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-3.5 text-sm shadow-xs transition-colors hover:border-primary/40">
      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <Label className="text-xs font-semibold flex items-center gap-1">
            <CreditCard className="size-3.5 text-primary" />
            کد پرسنلی *
          </Label>
          <Input
            value={localCode}
            placeholder={`مثال: 100${index + 1}`}
            onChange={(e) => setLocalCode(e.target.value)}
            onBlur={() => {
              if (localCode !== (person.personnelCode || "")) {
                onUpdate(personId, { personnelCode: localCode });
              }
            }}
            maxLength={25}
            className="font-mono dir-ltr text-right mt-1 h-8 text-xs"
          />
        </div>

        <div>
          <Label className="text-xs font-semibold flex items-center gap-1">
            <UserCheck className="size-3.5 text-primary" />
            کد ملی (۱۰ رقم) *
          </Label>
          <Input
            value={localNid}
            placeholder="مثال: 0012345678"
            onChange={(e) => setLocalNid(e.target.value)}
            onBlur={() => {
              if (localNid !== (person.nationalId || "")) {
                onUpdate(personId, { nationalId: localNid });
              }
            }}
            maxLength={10}
            className="font-mono dir-ltr text-right mt-1 h-8 text-xs"
          />
        </div>

        <div>
          <Label className="text-xs font-semibold">نام و نام خانوادگی *</Label>
          <Input
            value={localName}
            onChange={(e) => setLocalName(e.target.value)}
            onBlur={() => {
              if (localName !== person.name) {
                onUpdate(personId, { name: localName });
              }
            }}
            maxLength={60}
            className="mt-1 h-8 text-xs"
          />
        </div>

        <div>
          <Label className="text-xs font-semibold">سمت سازمانی / شغل *</Label>
          <Input
            value={localPosition}
            onChange={(e) => setLocalPosition(e.target.value)}
            onBlur={() => {
              if (localPosition !== person.position) {
                onUpdate(personId, { position: localPosition });
              }
            }}
            maxLength={60}
            className="mt-1 h-8 text-xs"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4 items-end pt-1">
        <div>
          <Label className="text-xs font-semibold">سطح دسترسی</Label>
          <select
            value={
              person.roleType ||
              (person.canSign ? (person.canRequestPermit ? "both" : "approver") : "requester")
            }
            onChange={(e) => {
              const rType = e.target.value as PersonnelRoleType;
              onUpdate(personId, {
                roleType: rType,
                canRequestPermit: rType === "requester" || rType === "both" || rType === "admin",
                canSign: rType === "approver" || rType === "both" || rType === "admin",
              });
            }}
            className="w-full mt-1 h-8 rounded-md border border-input bg-background px-2 text-xs font-medium"
          >
            <option value="both">درخواست‌دهنده و صاحب امضا</option>
            <option value="approver">صرفاً تاییدکننده و صاحب امضا</option>
            <option value="requester">صرفاً متقاضی ثبت پرمیت</option>
            <option value="admin">مدیر ارشد (تمام دسترسی‌ها)</option>
          </select>
        </div>

        <div>
          <Label className="text-xs font-semibold">نام کاربری اختیاری</Label>
          <Input
            value={localUsername}
            placeholder="مثلاً کد پرسنلی"
            onChange={(e) => setLocalUsername(e.target.value)}
            onBlur={() => {
              if (localUsername !== (person.username || "")) {
                onUpdate(personId, { username: localUsername });
              }
            }}
            maxLength={40}
            className="font-mono dir-ltr text-right mt-1 h-8 text-xs"
          />
        </div>

        <div>
          <Label className="text-xs font-semibold">کلمه عبور ورود</Label>
          <Input
            type="password"
            value={localPassword}
            placeholder="پیش‌فرض: 123"
            onChange={(e) => setLocalPassword(e.target.value)}
            onBlur={() => {
              if (localPassword !== (person.password || "")) {
                onUpdate(personId, { password: localPassword });
              }
            }}
            maxLength={40}
            className="font-mono mt-1 h-8 text-xs"
          />
        </div>

        <div>
          <Label className="text-xs font-semibold">شماره همراه (OTP)</Label>
          <Input
            value={localPhone}
            placeholder="09123456789"
            onChange={(e) => setLocalPhone(e.target.value)}
            onBlur={() => {
              if (localPhone !== (person.phone || person.messengerTarget || "")) {
                onUpdate(personId, {
                  phone: localPhone,
                  messengerTarget: localPhone,
                });
              }
            }}
            maxLength={30}
            className="font-mono dir-ltr text-right mt-1 h-8 text-xs"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={hasFace ? "outline" : "secondary"}
            onClick={() => onEnrollFace(person, index)}
            className="gap-1 text-xs h-7 px-2"
          >
            <ScanFace
              className={`size-3.5 ${hasFace ? "text-cyan-500" : "text-muted-foreground"}`}
            />
            {hasFace ? "اثر چهره ثبت شده ✓" : "ثبت چهره وب‌کم"}
          </Button>

          <Button
            type="button"
            size="sm"
            variant={hasBio ? "outline" : "secondary"}
            onClick={() => onRegisterBio(person, index)}
            className="gap-1 text-xs h-7 px-2"
          >
            <Fingerprint
              className={`size-3.5 ${hasBio ? "text-emerald-500" : "text-muted-foreground"}`}
            />
            {hasBio ? "اثر انگشت فعال ✓" : "ثبت اثر انگشت"}
          </Button>

          {person.canSign && (
            <Badge
              variant="outline"
              className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
            >
              صاحب امضا
            </Badge>
          )}
          {person.canRequestPermit && (
            <Badge
              variant="outline"
              className="text-[10px] bg-blue-500/10 text-blue-600 border-blue-500/30"
            >
              متقاضی پرمیت
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-muted-foreground text-[11px]">پیام‌رسان:</span>
            <select
              value={person.preferredMessenger || "eitaa"}
              onChange={(e) =>
                onUpdate(personId, {
                  preferredMessenger: e.target.value as MessengerChannel,
                })
              }
              className="h-7 rounded-md border border-input bg-background px-1.5 text-xs"
            >
              <option value="eitaa">ایتا</option>
              <option value="bale">بله</option>
              <option value="whatsapp">واتساپ</option>
              <option value="telegram">تلگرام</option>
              <option value="sms">SMS</option>
            </select>
          </div>

          <Button
            size="sm"
            variant="ghost"
            type="button"
            onClick={() => onDelete(personId)}
            className="text-destructive hover:bg-destructive/10 text-xs h-7 px-2 gap-1"
          >
            <Trash2 className="size-3" />
            حذف
          </Button>
        </div>
      </div>
    </div>
  );
});

interface WorkflowStepCardProps {
  step: WorkflowStep;
  index: number;
  total: number;
  onUpdate: (id: string, patch: Partial<WorkflowStep>) => void;
  onMove: (index: number, dir: -1 | 1) => void;
  onDelete: (id: string) => void;
}

const WorkflowStepCard = React.memo(function WorkflowStepCard({
  step,
  index,
  total,
  onUpdate,
  onMove,
  onDelete,
}: WorkflowStepCardProps) {
  const [localTitle, setLocalTitle] = useState(step.title);
  const [localRoleTitle, setLocalRoleTitle] = useState(step.roleTitle);

  useEffect(() => {
    setLocalTitle(step.title);
    setLocalRoleTitle(step.roleTitle);
  }, [step.title, step.roleTitle]);

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-3 shadow-xs">
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label className="text-xs">عنوان مرحله</Label>
          <Input
            value={localTitle}
            onChange={(e) => setLocalTitle(e.target.value)}
            onBlur={() => {
              if (localTitle !== step.title) {
                onUpdate(step.id, { title: localTitle });
              }
            }}
            maxLength={120}
            className="h-8 text-xs mt-1"
          />
        </div>
        <div>
          <Label className="text-xs">سمت تاییدکننده</Label>
          <Input
            value={localRoleTitle}
            onChange={(e) => setLocalRoleTitle(e.target.value)}
            onBlur={() => {
              if (localRoleTitle !== step.roleTitle) {
                onUpdate(step.id, { roleTitle: localRoleTitle });
              }
            }}
            maxLength={120}
            className="h-8 text-xs mt-1"
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-1.5 cursor-pointer">
          <Checkbox
            checked={Boolean(step.onlyIfLoto)}
            onCheckedChange={(v) => onUpdate(step.id, { onlyIfLoto: Boolean(v) })}
          />
          فقط وقتی مجوز LOTO دارد
        </label>
        <span className="text-muted-foreground">فقط برای انواع:</span>
        {PERMIT_TYPES.map((t) => (
          <label key={t.id} className="flex items-center gap-1.5 cursor-pointer">
            <Checkbox
              checked={step.onlyForTypes.includes(t.id)}
              onCheckedChange={(v) =>
                onUpdate(step.id, {
                  onlyForTypes: v
                    ? [...step.onlyForTypes, t.id]
                    : step.onlyForTypes.filter((x) => x !== t.id),
                })
              }
            />
            {t.short}
          </label>
        ))}
        <span className="text-muted-foreground">(خالی = همه انواع)</span>
      </div>
      <div className="flex items-center justify-between pt-1 border-t border-border/50">
        <div className="flex gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onMove(index, -1)}
            disabled={index === 0}
            className="h-7 text-xs px-2"
          >
            بالا
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onMove(index, 1)}
            disabled={index === total - 1}
            className="h-7 text-xs px-2"
          >
            پایین
          </Button>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onDelete(step.id)}
          className="text-destructive hover:bg-destructive/10 h-7 text-xs px-2 gap-1"
        >
          <Trash2 className="size-3.5" />
          حذف مرحله
        </Button>
      </div>
    </div>
  );
});

export default function SettingsView() {
  const { db, ready, updateSettings, replaceDb, resetDatabase, sync, runSync } = usePtwDb();
  const [s, setS] = useState<Settings>(db.settings);
  const [activeTab, setActiveTab] = useState("general");
  const [newUnit, setNewUnit] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const personnelImportRef = useRef<HTMLInputElement>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [n8nModalOpen, setN8nModalOpen] = useState(false);

  const [personnelSearch, setPersonnelSearch] = useState("");
  const deferredPersonnelSearch = useDeferredValue(personnelSearch);
  const [personnelPage, setPersonnelPage] = useState(1);
  const PERSONNEL_PAGE_SIZE = 10;

  const [faceModalOpen, setFaceModalOpen] = useState(false);
  const [personToEnroll, setPersonToEnroll] = useState<Person | undefined>(undefined);
  const [enrollPersonId, setEnrollPersonId] = useState<string>("");

  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (ready && !initialized) {
      setS(db.settings);
      setInitialized(true);
    }
  }, [ready, initialized, db.settings]);

  const handleDownloadTemplate = useCallback(() => {
    const csvContent = generatePersonnelTemplateCsv();
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ptw-personnel-template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("قالب اکسل/CSV نمونه پرسنل دریافت شد.");
  }, []);

  const handleExportPersonnel = useCallback(() => {
    exportPersonnelToCsv(s.people || []);
    toast.success("فایل اکسل/CSV پرسنل صادر شد.");
  }, [s.people]);

  const handleImportPersonnel = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const imported = parsePersonnelImportFile(text);
        if (imported.length === 0) {
          toast.error("هیچ پرسنل معتبری در فایل یافت نشد.");
          return;
        }
        setS((prev) => ({
          ...prev,
          people: [...(prev.people || []), ...imported],
        }));
        toast.success(`${imported.length} نفر پرسنل با موفقیت به لیست افزوده شدند.`);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        toast.error("خطا در پردازش فایل: " + (msg || ""));
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }, []);

  const handleRegisterBiometricsForPerson = useCallback(async (person: Person) => {
    if (!person) return;
    const res = await registerBiometricCredential(person);
    if (res.success && res.credentialId) {
      setS((prev) => ({
        ...prev,
        people: (prev.people || []).map((p) =>
          p.id === person.id
            ? {
                ...p,
                biometricKeyId: res.credentialId,
                biometricEnrolledAt: new Date().toISOString(),
              }
            : p,
        ),
      }));
      toast.success(
        `اثر انگشت برای «${person.name}» ثبت شد. جهت ذخیره نهایی، دکمه ذخیره تغییرات را بزنید.`,
      );
    } else {
      toast.error(res.error || "خطا در ثبت اثر انگشت");
    }
  }, []);

  const handleStartFaceEnroll = useCallback((person: Person) => {
    if (!person) return;
    setPersonToEnroll(person);
    setEnrollPersonId(person.id || "");
    setFaceModalOpen(true);
  }, []);

  const handleFaceEnrollDone = useCallback(
    (template: string) => {
      if (!enrollPersonId) return;
      setS((prev) => ({
        ...prev,
        people: (prev.people || []).map((p) =>
          p.id === enrollPersonId
            ? {
                ...p,
                faceTemplate: template,
                faceEnrolledAt: new Date().toISOString(),
              }
            : p,
        ),
      }));
      toast.success("الگوی چهره با موفقیت ذخیره شد");
    },
    [enrollPersonId],
  );

  const updatePerson = useCallback((id: string, patch: Partial<Person>) => {
    setS((prev) => ({
      ...prev,
      people: (prev.people || []).map((p, idx) =>
        (p.id || `person_${idx}`) === id ? { ...p, ...patch } : p,
      ),
    }));
  }, []);

  const deletePerson = useCallback((id: string) => {
    setS((prev) => ({
      ...prev,
      people: (prev.people || []).filter((p, idx) => (p.id || `person_${idx}`) !== id),
    }));
  }, []);

  const patchStep = useCallback((id: string, patch: Partial<WorkflowStep>) => {
    setS((prev) => ({
      ...prev,
      workflow: prev.workflow.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
  }, []);

  const moveStep = useCallback((index: number, dir: -1 | 1) => {
    setS((prev) => {
      const w = [...prev.workflow];
      const j = index + dir;
      if (j < 0 || j >= w.length) return prev;
      const [it] = w.splice(index, 1);
      w.splice(j, 0, it);
      return { ...prev, workflow: w };
    });
  }, []);

  const deleteStep = useCallback((id: string) => {
    setS((prev) => ({
      ...prev,
      workflow: prev.workflow.filter((w) => w.id !== id),
    }));
  }, []);

  const handleSaveAll = useCallback(async () => {
    await updateSettings(s);
    toast.success("تنظیمات با موفقیت در پایگاه‌داده سرور ذخیره شد");
  }, [updateSettings, s]);

  const rawPeople = useMemo(() => s.people || [], [s.people]);
  const filteredPeople = useMemo(() => {
    const q = deferredPersonnelSearch.trim().toLowerCase();
    if (!q) return rawPeople;
    return rawPeople.filter((p) => {
      const text =
        `${p.name || ""} ${p.position || ""} ${p.personnelCode || ""} ${p.nationalId || ""} ${p.phone || ""} ${p.username || ""}`.toLowerCase();
      return text.includes(q);
    });
  }, [rawPeople, deferredPersonnelSearch]);

  const totalPersonnelPages = Math.max(1, Math.ceil(filteredPeople.length / PERSONNEL_PAGE_SIZE));
  const currentPersonnelPage = Math.min(personnelPage, totalPersonnelPages);

  const paginatedPeople = useMemo(() => {
    const start = (currentPersonnelPage - 1) * PERSONNEL_PAGE_SIZE;
    return filteredPeople.slice(start, start + PERSONNEL_PAGE_SIZE);
  }, [filteredPeople, currentPersonnelPage]);

  const authConfig = s.authConfig || DEFAULT_SETTINGS.authConfig!;
  const otpConfig = s.otpConfig || DEFAULT_SETTINGS.otpConfig!;
  const smsIr = s.smsIr || DEFAULT_SETTINGS.smsIr!;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Building2 className="size-6 text-primary" />
            تنظیمات و پیکربندی سامانه
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            پیکربندی هویت سازمان، پرسنل، گیت امنیتی، مراحل گردش کار و پایگاه‌داده شبکه LAN.
          </p>
        </div>
        <Button
          onClick={() => void handleSaveAll()}
          size="sm"
          className="gap-1.5 text-xs shadow-sm"
        >
          <Save className="size-3.5" />
          ذخیره تغییرات در سرور
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid grid-cols-3 sm:grid-cols-6 h-auto p-1 bg-muted/60 rounded-xl gap-1">
          <TabsTrigger value="general" className="gap-1.5 text-xs py-2">
            <Building2 className="size-3.5" />
            سازمان و واحدها
          </TabsTrigger>
          <TabsTrigger value="personnel" className="gap-1.5 text-xs py-2">
            <Users className="size-3.5" />
            پرسنل و کاربران ({fa(rawPeople.length)})
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-1.5 text-xs py-2">
            <Lock className="size-3.5" />
            امنیت و ورود
          </TabsTrigger>
          <TabsTrigger value="workflow" className="gap-1.5 text-xs py-2">
            <Workflow className="size-3.5" />
            گردش تایید
          </TabsTrigger>
          <TabsTrigger value="integrations" className="gap-1.5 text-xs py-2">
            <Zap className="size-3.5" />
            اتصالات و پیامک
          </TabsTrigger>
          <TabsTrigger value="sync" className="gap-1.5 text-xs py-2">
            <Share2 className="size-3.5" />
            سرور شبکه و بایگانی
          </TabsTrigger>
        </TabsList>

        {/* تب ۱: مشخصات سازمان و واحدها */}
        <TabsContent value="general" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="size-4 text-primary" />
                مشخصات عمومی سازمان
              </CardTitle>
              <CardDescription className="text-xs">
                نام و عنوان رسمی در سربرگ تمام مجوزهای کار و فرم‌های چاپی درج می‌شود.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label className="text-xs">نام شرکت یا مجتمع صنعتی</Label>
                  <Input
                    value={s.companyName}
                    onChange={(e) => setS((prev) => ({ ...prev, companyName: e.target.value }))}
                    maxLength={120}
                    className="mt-1 h-9 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs">نام سایت / کارخانه</Label>
                  <Input
                    value={s.plantName}
                    onChange={(e) => setS((prev) => ({ ...prev, plantName: e.target.value }))}
                    maxLength={120}
                    className="mt-1 h-9 text-xs"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs block mb-2">
                  مدت پیش‌فرض اعتبار بر اساس نوع مجوز (ساعت)
                </Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {PERMIT_TYPES.map((pt) => (
                    <div key={pt.id} className="space-y-1">
                      <span className="text-[11px] text-muted-foreground block">{pt.short}</span>
                      <Input
                        type="number"
                        min={1}
                        max={720}
                        value={s.defaultDurationHours?.[pt.id] ?? 8}
                        onChange={(e) => {
                          const val = Math.max(1, Number(e.target.value) || 8);
                          setS((prev) => ({
                            ...prev,
                            defaultDurationHours: {
                              ...DEFAULT_SETTINGS.defaultDurationHours,
                              ...prev.defaultDurationHours,
                              [pt.id]: val,
                            },
                          }));
                        }}
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Layers className="size-4 text-primary" />
                واحدهای عملیاتی کارخانه
              </CardTitle>
              <CardDescription className="text-xs">
                واحدهایی که در فرم ثبت مجوز به عنوان محل اجرا قابل انتخاب هستند.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {s.units.map((u, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 rounded-md bg-secondary px-2.5 py-1 text-xs text-secondary-foreground"
                  >
                    {u}
                    <button
                      type="button"
                      onClick={() =>
                        setS((prev) => ({ ...prev, units: prev.units.filter((_, j) => j !== i) }))
                      }
                      className="text-muted-foreground hover:text-destructive text-sm"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <Input
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  placeholder="نام واحد جدید (مثلاً: واحد تولید، انبار مرکزی)"
                  maxLength={60}
                  className="h-8 text-xs max-w-sm"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newUnit.trim()) {
                      e.preventDefault();
                      setS((prev) => ({ ...prev, units: [...prev.units, newUnit.trim()] }));
                      setNewUnit("");
                    }
                  }}
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (!newUnit.trim()) return;
                    setS((prev) => ({ ...prev, units: [...prev.units, newUnit.trim()] }));
                    setNewUnit("");
                  }}
                  className="gap-1 text-xs h-8"
                >
                  <Plus className="size-3.5" />
                  افزودن واحد
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* تب ۲: پرسنل و کاربران */}
        <TabsContent value="personnel" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="size-4 text-primary" />
                    بانک اطلاعات پرسنل و کاربران سامانه
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    تعریف متقاضیان، سرپرستان و صاحبان امضا (ذخیره‌سازی مشترک در جدول personnel).
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadTemplate}
                    className="gap-1 text-xs h-8"
                  >
                    <Download className="size-3.5" />
                    دانلود فایل نمونه اکسل
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => personnelImportRef.current?.click()}
                    className="gap-1 text-xs h-8"
                  >
                    <FileSpreadsheet className="size-3.5" />
                    بارگذاری اکسل / CSV
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleExportPersonnel}
                    className="gap-1 text-xs h-8"
                  >
                    <Upload className="size-3.5" />
                    خروجی اکسل پرسنل
                  </Button>
                  <input
                    ref={personnelImportRef}
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={handleImportPersonnel}
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const newId = uid();
                      const nextNum = (s.people || []).length + 1;
                      setS((prev) => ({
                        ...prev,
                        people: [
                          {
                            id: newId,
                            name: `پرسنل جدید ${nextNum}`,
                            position: "کارشناس",
                            personnelCode: `100${nextNum}`,
                            nationalId: "",
                            roleType: "both",
                            canSign: true,
                            canRequestPermit: true,
                            password: "123",
                            preferredMessenger: "eitaa",
                          },
                          ...(prev.people || []),
                        ],
                      }));
                      setPersonnelPage(1);
                      toast.info("ردیف پرسنل جدید افزوده شد.");
                    }}
                    className="gap-1 text-xs h-8"
                  >
                    <Plus className="size-3.5" />
                    افزودن پرسنل جدید
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                <div className="relative w-full max-w-sm">
                  <Search className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={personnelSearch}
                    onChange={(e) => {
                      setPersonnelSearch(e.target.value);
                      setPersonnelPage(1);
                    }}
                    placeholder="جستجو در نام، سمت، کد پرسنلی، کد ملی یا شماره همراه…"
                    className="pr-8 h-8 text-xs"
                  />
                </div>
                <div className="text-xs text-muted-foreground">
                  نمایش {fa(paginatedPeople.length)} از مجموع {fa(rawPeople.length)} نفر پرسنل
                  {personnelSearch.trim() && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setPersonnelSearch("")}
                      className="text-xs h-7 px-1.5 mr-1 gap-1 text-primary"
                    >
                      <RotateCcw className="size-3" />
                      پاکسازی جستجو
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                {paginatedPeople.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                    پرسنلی مطابق عبارت جستجو یافت نشد.
                  </div>
                ) : (
                  paginatedPeople.map((p, idx) => (
                    <PersonnelCard
                      key={p.id || idx}
                      person={p}
                      index={(currentPersonnelPage - 1) * PERSONNEL_PAGE_SIZE + idx}
                      onUpdate={updatePerson}
                      onDelete={deletePerson}
                      onEnrollFace={handleStartFaceEnroll}
                      onRegisterBio={handleRegisterBiometricsForPerson}
                    />
                  ))
                )}
              </div>

              {totalPersonnelPages > 1 && (
                <div className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                  <span>
                    صفحه {fa(currentPersonnelPage)} از {fa(totalPersonnelPages)}
                  </span>
                  <div className="flex gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPersonnelPage <= 1}
                      onClick={() => setPersonnelPage((p) => Math.max(1, p - 1))}
                      className="h-7 text-xs px-2 gap-1"
                    >
                      <ChevronRight className="size-3" />
                      قبلی
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPersonnelPage >= totalPersonnelPages}
                      onClick={() => setPersonnelPage((p) => Math.min(totalPersonnelPages, p + 1))}
                      className="h-7 text-xs px-2 gap-1"
                    >
                      بعدی
                      <ChevronLeft className="size-3" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* تب ۳: امنیت و گیت ورود */}
        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" />
                گیت احراز هویت سازمانی و نشست ورود
              </CardTitle>
              <CardDescription className="text-xs">
                تنظیم الزام ورود کاربران با کد پرسنلی، کد ملی، اثر انگشت، وب‌کم یا رمز عبور.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="flex items-start gap-3 rounded-lg border border-border/70 p-3 text-xs cursor-pointer hover:bg-muted/30">
                <Switch
                  checked={Boolean(authConfig.requireLogin)}
                  onCheckedChange={(v) =>
                    setS((prev) => ({
                      ...prev,
                      authConfig: {
                        ...authConfig,
                        requireLogin: Boolean(v),
                      },
                    }))
                  }
                  className="mt-0.5"
                />
                <div>
                  <span className="font-semibold text-foreground text-sm block">
                    فعال‌سازی گیت اجباری ورود به سیستم
                  </span>
                  <span className="text-muted-foreground mt-0.5 block">
                    در صورت فعال بودن، کاربران پیش از دسترسی به فرم‌ها باید هویت سازمانی خود را
                    تایید کنند.
                  </span>
                </div>
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-center gap-2 text-xs cursor-pointer rounded-lg border border-border/60 p-3">
                  <Checkbox
                    checked={Boolean(authConfig.enableBiometrics)}
                    onCheckedChange={(v) =>
                      setS((prev) => ({
                        ...prev,
                        authConfig: { ...authConfig, enableBiometrics: Boolean(v) },
                      }))
                    }
                  />
                  ورود و امضا با حسگر اثر انگشت (WebAuthn) مجاز باشد
                </label>

                <label className="flex items-center gap-2 text-xs cursor-pointer rounded-lg border border-border/60 p-3">
                  <Checkbox
                    checked={Boolean(authConfig.enableFaceRecognition)}
                    onCheckedChange={(v) =>
                      setS((prev) => ({
                        ...prev,
                        authConfig: { ...authConfig, enableFaceRecognition: Boolean(v) },
                      }))
                    }
                  />
                  ورود و امضا با تشخیص چهره زنده وب‌کم مجاز باشد
                </label>

                <label className="flex items-center gap-2 text-xs cursor-pointer rounded-lg border border-border/60 p-3">
                  <Checkbox
                    checked={Boolean(authConfig.autoPrefillSignature)}
                    onCheckedChange={(v) =>
                      setS((prev) => ({
                        ...prev,
                        authConfig: { ...authConfig, autoPrefillSignature: Boolean(v) },
                      }))
                    }
                  />
                  درج خودکار امضای ذخیره‌شده کاربر جاری در صورت وجود
                </label>

                <label className="flex items-center gap-2 text-xs cursor-pointer rounded-lg border border-border/60 p-3">
                  <Checkbox
                    checked={Boolean(otpConfig.enabled)}
                    onCheckedChange={(v) =>
                      setS((prev) => ({
                        ...prev,
                        otpConfig: { ...otpConfig, enabled: Boolean(v) },
                      }))
                    }
                  />
                  الزام احراز هویت دو مرحله‌ای پیامکی (OTP) هنگام امضای مجوز
                </label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* تب ۴: گردش کار و مراحل تایید */}
        <TabsContent value="workflow" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Workflow className="size-4 text-primary" />
                    مراحل زنجیره امضا و گردش کار
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    ترتیب مراحل تایید مجوز از مرحله درخواست تا صدور، تعلیق و بستن نهایی.
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    const step: WorkflowStep = {
                      id: uid(),
                      title: "مرحله جدید تایید",
                      roleTitle: "سمت تاییدکننده",
                      required: true,
                      onlyForTypes: [],
                    };
                    setS((prev) => ({ ...prev, workflow: [...prev.workflow, step] }));
                  }}
                  className="gap-1 text-xs h-8"
                >
                  <Plus className="size-3.5" />
                  افزودن مرحله تایید
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {s.workflow.map((st, i) => (
                <WorkflowStepCard
                  key={st.id}
                  step={st}
                  index={i}
                  total={s.workflow.length}
                  onUpdate={patchStep}
                  onMove={moveStep}
                  onDelete={deleteStep}
                />
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* تب ۵: اتصالات و پیامک */}
        <TabsContent value="integrations" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Cpu className="size-4 text-primary" />
                    اتصال به موتور اتوماسیون سازمانی n8n
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    ارسال اعلان‌های لحظه‌ای به پیام‌رسان‌های ایرانی (ایتا، بله) و واتساپ هنگام گردش
                    کار.
                  </CardDescription>
                </div>
                <Button
                  onClick={() => setN8nModalOpen(true)}
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-xs h-8"
                >
                  <Zap className="size-3.5 text-primary" />
                  پیکربندی جریان‌های n8n
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label className="text-xs">آدرس وب‌هوک n8n (Webhook URL)</Label>
                <Input
                  dir="ltr"
                  value={s.n8nWebhookUrl || ""}
                  placeholder="https://n8n.your-company.ir/webhook/ptw-permit-status-changed"
                  onChange={(e) => setS((prev) => ({ ...prev, n8nWebhookUrl: e.target.value }))}
                  className="mt-1 font-mono text-xs h-8"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Smartphone className="size-4 text-primary" />
                تنظیمات پیامک سریع OTP (سامانه SMS.ir)
              </CardTitle>
              <CardDescription className="text-xs">
                ارسال خودکار کد یکبار مصرف پیامکی با الگوی سریع بدون معطلی در صف مخابرات.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <Switch
                  checked={Boolean(smsIr.enabled)}
                  onCheckedChange={(v) =>
                    setS((prev) => ({
                      ...prev,
                      smsIr: { ...smsIr, enabled: Boolean(v) },
                    }))
                  }
                />
                فعال‌سازی ارسال خودکار پیامک با SMS.ir
              </label>

              <div>
                <Label className="text-xs">کلید API سامانه SMS.ir</Label>
                <Input
                  type="password"
                  dir="ltr"
                  value={smsIr.apiKey || ""}
                  placeholder="کلید احراز هویت SMS.ir"
                  onChange={(e) =>
                    setS((prev) => ({
                      ...prev,
                      smsIr: { ...smsIr, apiKey: e.target.value },
                    }))
                  }
                  className="mt-1 font-mono text-xs h-8"
                />
              </div>

              <div>
                <Label className="text-xs">شناسه قالب پیامک تایید (Template ID)</Label>
                <Input
                  dir="ltr"
                  value={smsIr.templateId || ""}
                  placeholder="مثال: 100023"
                  onChange={(e) =>
                    setS((prev) => ({
                      ...prev,
                      smsIr: { ...smsIr, templateId: e.target.value },
                    }))
                  }
                  className="mt-1 font-mono text-xs h-8 w-40"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* تب ۶: سرور شبکه LAN، پشتیبان و بازنشانی */}
        <TabsContent value="sync" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Database className="size-4 text-primary" />
                وضعیت پایگاه‌داده مرکزی سرور شبکه LAN (Express + SQLite)
              </CardTitle>
              <CardDescription className="text-xs">
                تمام داده‌های مجوزها، قفل‌های LOTO، پرسنل، تنظیمات و اعلان‌ها در پایگاه‌داده مرکزی
                سرور ذخیره و به‌صورت مشترک بین کاربران LAN همگام‌سازی می‌شوند.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-md border border-border p-3 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    وضعیت اتصال به سرور:{" "}
                    {sync.connected ? (
                      <span className="font-semibold text-emerald-600">متصل و فعال ✓</span>
                    ) : (
                      <span className="font-semibold text-destructive">خطا در اتصال</span>
                    )}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {sync.lastSyncAt
                      ? `آخرین همگام‌سازی: ${toJalaliDateTime(sync.lastSyncAt)}`
                      : "در حال دریافت..."}
                  </span>
                </div>
                {sync.error && <p className="mt-1 text-xs text-destructive">خطا: {sync.error}</p>}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={sync.busy}
                  onClick={async () => {
                    await runSync(false);
                    toast.success("اطلاعات از سرور مرکزی بروزرسانی شد");
                  }}
                  className="gap-1.5 text-xs h-8"
                >
                  <RefreshCw className={`size-3.5 ${sync.busy ? "animate-spin" : ""}`} />
                  همگام‌سازی فوری با سرور
                </Button>

                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => void resetDatabase()}
                  className="gap-1.5 text-xs h-8"
                >
                  <RotateCcw className="size-3.5" />
                  بازنشانی به داده‌های اولیه (۵ مجوز + ۳ LOTO)
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">پشتیبان‌گیری و انتقال داده‌ها</CardTitle>
              <CardDescription className="text-xs">
                خروجی گرفتن و بازیابی کامل اطلاعات پایگاه‌داده به صورت فایل JSON
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.href = getWorkPermitsExportUrl();
                    a.download = `ptw-export-${new Date().toISOString().slice(0, 10)}.json`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    toast.success("خروجی JSON از سرور دانلود شد");
                  }}
                  className="gap-1 text-xs h-8"
                >
                  <Download className="size-3.5" />
                  دریافت خروجی JSON سرور
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportDb(db)}
                  className="gap-1 text-xs h-8"
                >
                  <Download className="size-3.5" />
                  پشتیبان سریع کلاینت
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileRef.current?.click()}
                  className="gap-1 text-xs h-8"
                >
                  <Upload className="size-3.5" />
                  بارگذاری فایل پشتیبان در سرور
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const next = await importDbFromFile(file);
                      await replaceDb(next);
                      toast.success("بایگانی با موفقیت به سرور بازیابی شد");
                    } catch (err) {
                      toast.error((err as Error).message);
                    }
                    e.target.value = "";
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-primary/30 bg-primary/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Info className="size-4 text-primary" />
                  درباره نرم‌افزار و نسخه
                </span>
                <span className="text-xs font-mono font-semibold text-primary">{APP_VERSION}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">
                نسخه SPA + Express + SQLite طراحی‌شده جهت اجرا با PM2 روی ویندوز سرور شبکه LAN.
              </p>
              <Button onClick={() => setAboutOpen(true)} size="sm" className="gap-1.5 text-xs h-8">
                <Info className="size-3.5" />
                مشاهده اطلاعات سامانه
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {aboutOpen && (
        <React.Suspense fallback={null}>
          <LazyAboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
        </React.Suspense>
      )}

      {n8nModalOpen && (
        <React.Suspense fallback={null}>
          <LazyN8nIntegrationModal
            open={n8nModalOpen}
            onClose={() => setN8nModalOpen(false)}
            settings={s}
            onUpdateSettings={setS}
          />
        </React.Suspense>
      )}

      {faceModalOpen && (
        <React.Suspense fallback={null}>
          <LazyFaceScannerModal
            open={faceModalOpen}
            mode="enroll"
            personToEnroll={personToEnroll}
            peopleList={s.people || []}
            onClose={() => {
              setFaceModalOpen(false);
              setPersonToEnroll(undefined);
              setEnrollPersonId("");
            }}
            onEnrollSuccess={handleFaceEnrollDone}
          />
        </React.Suspense>
      )}
    </div>
  );
}
