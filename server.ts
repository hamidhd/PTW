import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import {
  bulkDeleteWorkPermits,
  createLotoRecord,
  createNotification,
  createPersonnel,
  createWorkPermit,
  deleteLotoRecord,
  deleteWorkPermit,
  getAllLotoRecords,
  getAllWorkPermits,
  getDatabaseStats,
  getNotifications,
  getPersonnelList,
  getSettings,
  getWorkPermitById,
  initDatabase,
  markNotificationAsRead,
  resetDatabaseToInitial,
  syncPersonnelList,
  updateLotoRecord,
  updateSettings,
  updateWorkPermit,
  type WorkPermitInput,
} from "./server/db";
import { verifySignedToken } from "./src/lib/ptw/n8n";

function getCliArg(name: string): string | undefined {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  const prefix = `--${name}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

function normalizeBasePath(raw?: string): string {
  const trimmed = (raw || "/ptw").trim();
  if (!trimmed || trimmed === "/") return "";
  return `/${trimmed.replace(/^\/+|\/+$/g, "")}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const PORT = Number(getCliArg("port") || process.env.PORT || 3005);
const BASE_PATH = normalizeBasePath(process.env.BASE_PATH);
const IS_PROD = process.env.NODE_ENV === "production";

// Initialize SQLite database & seed initial data if empty
initDatabase();

const workPermitCreateSchema = z
  .object({
    id: z.string().min(1).max(120).optional(),
    permitNumber: z.string().min(1).max(120).optional(),
    number: z.string().min(1).max(120).optional(),
    applicantId: z.string().max(120).nullable().optional(),
    workType: z.string().min(1).max(80).optional(),
    type: z.string().min(1).max(80).optional(),
    location: z.string().min(1).max(300),
    startDate: z.string().min(1).max(120).optional(),
    startAt: z.string().min(1).max(120).optional(),
    endDate: z.string().min(1).max(120).optional(),
    endAt: z.string().min(1).max(120).optional(),
    status: z.string().min(1).max(60).optional(),
    approverId: z.string().max(120).nullable().optional(),
    riskLevel: z.string().max(60).nullable().optional(),
    description: z.string().max(3000).optional(),
    safetyMeasures: z.string().max(10000).nullable().optional(),
  })
  .passthrough()
  .refine((d) => Boolean(d.workType || d.type), {
    message: "نوع مجوز کار الزامی است",
  });

const workPermitUpdateSchema = z
  .object({
    id: z.string().min(1).max(120).optional(),
    permitNumber: z.string().min(1).max(120).optional(),
    number: z.string().min(1).max(120).optional(),
    applicantId: z.string().max(120).nullable().optional(),
    workType: z.string().min(1).max(80).optional(),
    type: z.string().min(1).max(80).optional(),
    location: z.string().min(1).max(300).optional(),
    startDate: z.string().min(1).max(120).optional(),
    startAt: z.string().min(1).max(120).optional(),
    endDate: z.string().min(1).max(120).optional(),
    endAt: z.string().min(1).max(120).optional(),
    status: z.string().min(1).max(60).optional(),
    approverId: z.string().max(120).nullable().optional(),
    riskLevel: z.string().max(60).nullable().optional(),
    description: z.string().max(3000).optional(),
    safetyMeasures: z.string().max(10000).nullable().optional(),
  })
  .passthrough();

const bulkDeleteSchema = z.object({
  ids: z.array(z.string().min(1).max(120)).min(1, "حداقل یک شناسه برای حذف لازم است"),
});

const lotoCreateSchema = z
  .object({
    id: z.string().min(1).max(120).optional(),
    permitId: z.string().min(1).max(120).optional(),
    equipmentId: z.string().min(1).max(300).optional(),
    equipment: z.string().min(1).max(300).optional(),
    lockType: z.string().max(120).optional(),
    lockNumber: z.string().max(120).optional(),
    tagNumber: z.string().max(120).optional(),
    appliedBy: z.string().max(120).optional(),
    appliedAt: z.string().max(120).optional(),
    removedBy: z.string().max(120).nullable().optional(),
    removedAt: z.string().max(120).nullable().optional(),
    status: z.enum(["active", "released"]).optional(),
  })
  .passthrough()
  .refine((d) => Boolean(d.equipmentId || d.equipment), {
    message: "نام یا شناسه تجهیز الزامی است",
  });

const lotoUpdateSchema = z
  .object({
    id: z.string().min(1).max(120).optional(),
    permitId: z.string().min(1).max(120).optional(),
    equipmentId: z.string().min(1).max(300).optional(),
    lockType: z.string().max(120).optional(),
    tagNumber: z.string().max(120).optional(),
    appliedBy: z.string().max(120).optional(),
    appliedAt: z.string().max(120).optional(),
    removedBy: z.string().max(120).nullable().optional(),
    removedAt: z.string().max(120).nullable().optional(),
    status: z.enum(["active", "released"]).optional(),
  })
  .passthrough();

const personnelCreateSchema = z
  .object({
    id: z.string().min(1).max(120).optional(),
    code: z.string().max(60).optional(),
    personnelCode: z.string().max(60).optional(),
    name: z.string().min(1, "نام پرسنل الزامی است").max(160),
    unit: z.string().max(160).optional(),
    jobTitle: z.string().max(160).optional(),
    position: z.string().max(160).optional(),
  })
  .passthrough();

const notificationCreateSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  permitId: z.string().max(120).nullable().optional(),
  title: z.string().min(1).max(200),
  message: z.string().min(1).max(1000),
  isRead: z.boolean().optional(),
});

const settingsUpdateSchema = z
  .object({
    companyName: z.string().max(200).optional(),
    plantName: z.string().max(200).optional(),
    units: z.array(z.string().max(160)).optional(),
    people: z.array(z.record(z.unknown())).optional(),
    workflow: z.array(z.record(z.unknown())).optional(),
  })
  .passthrough();

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

const apiRouter = express.Router();

apiRouter.get("/health", (_req: Request, res: Response) => {
  try {
    const counts = getDatabaseStats();
    res.json({
      ok: true,
      status: "healthy",
      basePath: BASE_PATH || "/",
      counts,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Health check error:", err);
    res.status(500).json({ ok: false, error: "خطا در بررسی وضعیت سرور" });
  }
});

// Work Permits CRUD + Bulk/Reset/Export
apiRouter.get("/work-permits", (_req: Request, res: Response) => {
  try {
    const permits = getAllWorkPermits();
    res.json({ ok: true, data: permits });
  } catch (err) {
    console.error("GET /work-permits error:", err);
    res.status(500).json({ ok: false, error: "خطا در دریافت فهرست مجوزهای کار" });
  }
});

apiRouter.get("/work-permits/export", (_req: Request, res: Response) => {
  try {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      workPermits: getAllWorkPermits(),
      lotoRecords: getAllLotoRecords(),
      personnel: getPersonnelList(),
      settings: getSettings(),
      notifications: getNotifications(),
    };
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="ptw-export-${new Date().toISOString().slice(0, 10)}.json"`,
    );
    res.send(JSON.stringify(payload, null, 2));
  } catch (err) {
    console.error("GET /work-permits/export error:", err);
    res.status(500).json({ ok: false, error: "خطا در تهیه خروجی JSON" });
  }
});

apiRouter.post("/work-permits/bulk-delete", (req: Request, res: Response) => {
  const parsed = bulkDeleteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "داده‌های ورودی معتبر نیست",
    });
    return;
  }

  try {
    const deletedCount = bulkDeleteWorkPermits(parsed.data.ids);
    res.json({ ok: true, deletedCount });
  } catch (err) {
    console.error("POST /work-permits/bulk-delete error:", err);
    res.status(500).json({ ok: false, error: "خطا در حذف گروهی مجوزها" });
  }
});

apiRouter.post("/work-permits/reset", (_req: Request, res: Response) => {
  try {
    const resetData = resetDatabaseToInitial();
    res.json({ ok: true, data: resetData });
  } catch (err) {
    console.error("POST /work-permits/reset error:", err);
    res.status(500).json({ ok: false, error: "خطا در بازنشانی داده‌های اولیه" });
  }
});

apiRouter.post("/work-permits", (req: Request, res: Response) => {
  const parsed = workPermitCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "اطلاعات مجوز کار معتبر نیست",
    });
    return;
  }

  try {
    const created = createWorkPermit(parsed.data as WorkPermitInput);
    if (created) {
      createNotification({
        permitId: created.id,
        title: `ثبت مجوز ${created.number}`,
        message: `مجوز کار در واحد ${created.unit || created.location} با وضعیت «${created.status}» ثبت شد.`,
      });
    }
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    console.error("POST /work-permits error:", err);
    res.status(500).json({ ok: false, error: "خطا در ثبت مجوز کار" });
  }
});

apiRouter.put("/work-permits", (req: Request, res: Response) => {
  const parsed = workPermitUpdateSchema.safeParse(req.body);
  if (!parsed.success || !parsed.data.id) {
    res.status(400).json({
      ok: false,
      error: !parsed.success
        ? parsed.error.issues[0]?.message || "داده‌های بروزرسانی معتبر نیست"
        : "شناسه مجوز (id) الزامی است",
    });
    return;
  }

  try {
    const updated = updateWorkPermit(parsed.data.id, parsed.data as Partial<WorkPermitInput>);
    if (!updated) {
      res.status(404).json({ ok: false, error: "مجوز کار مورد نظر یافت نشد" });
      return;
    }
    res.json({ ok: true, data: updated });
  } catch (err) {
    console.error("PUT /work-permits error:", err);
    res.status(500).json({ ok: false, error: "خطا در بروزرسانی مجوز کار" });
  }
});

apiRouter.delete("/work-permits", (req: Request, res: Response) => {
  const id = String(req.query.id || req.body?.id || "").trim();
  if (!id) {
    res.status(400).json({ ok: false, error: "شناسه مجوز برای حذف الزامی است" });
    return;
  }

  try {
    const deleted = deleteWorkPermit(id);
    if (!deleted) {
      res.status(404).json({ ok: false, error: "مجوز کار مورد نظر یافت نشد" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /work-permits error:", err);
    res.status(500).json({ ok: false, error: "خطا در حذف مجوز کار" });
  }
});

apiRouter.get("/work-permits/:id", (req: Request, res: Response) => {
  try {
    const permit = getWorkPermitById(String(req.params.id));
    if (!permit) {
      res.status(404).json({ ok: false, error: "مجوز کار مورد نظر یافت نشد" });
      return;
    }
    res.json({ ok: true, data: permit });
  } catch (err) {
    console.error("GET /work-permits/:id error:", err);
    res.status(500).json({ ok: false, error: "خطا در دریافت جزئیات مجوز" });
  }
});

apiRouter.put("/work-permits/:id", (req: Request, res: Response) => {
  const parsed = workPermitUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "داده‌های بروزرسانی معتبر نیست",
    });
    return;
  }

  try {
    const id = String(req.params.id);
    const updated = updateWorkPermit(id, parsed.data as Partial<WorkPermitInput>);
    if (!updated) {
      res.status(404).json({ ok: false, error: "مجوز کار مورد نظر یافت نشد" });
      return;
    }
    res.json({ ok: true, data: updated });
  } catch (err) {
    console.error("PUT /work-permits/:id error:", err);
    res.status(500).json({ ok: false, error: "خطا در بروزرسانی مجوز کار" });
  }
});

apiRouter.delete("/work-permits/:id", (req: Request, res: Response) => {
  try {
    const deleted = deleteWorkPermit(String(req.params.id));
    if (!deleted) {
      res.status(404).json({ ok: false, error: "مجوز کار مورد نظر یافت نشد" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /work-permits/:id error:", err);
    res.status(500).json({ ok: false, error: "خطا در حذف مجوز کار" });
  }
});

// LOTO Records CRUD
apiRouter.get("/loto-records", (_req: Request, res: Response) => {
  try {
    res.json({ ok: true, data: getAllLotoRecords() });
  } catch (err) {
    console.error("GET /loto-records error:", err);
    res.status(500).json({ ok: false, error: "خطا در دریافت رکوردهای LOTO" });
  }
});

apiRouter.post("/loto-records", (req: Request, res: Response) => {
  const parsed = lotoCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "اطلاعات رکورد LOTO معتبر نیست",
    });
    return;
  }

  try {
    const created = createLotoRecord(parsed.data);
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    console.error("POST /loto-records error:", err);
    res.status(500).json({ ok: false, error: "خطا در ثبت رکورد LOTO" });
  }
});

apiRouter.put("/loto-records", (req: Request, res: Response) => {
  const parsed = lotoUpdateSchema.safeParse(req.body);
  if (!parsed.success || !parsed.data.id) {
    res.status(400).json({
      ok: false,
      error: !parsed.success
        ? parsed.error.issues[0]?.message || "اطلاعات بروزرسانی LOTO معتبر نیست"
        : "شناسه رکورد LOTO الزامی است",
    });
    return;
  }

  try {
    const updated = updateLotoRecord(parsed.data.id, parsed.data);
    if (!updated) {
      res.status(404).json({ ok: false, error: "رکورد LOTO مورد نظر یافت نشد" });
      return;
    }
    res.json({ ok: true, data: updated });
  } catch (err) {
    console.error("PUT /loto-records error:", err);
    res.status(500).json({ ok: false, error: "خطا در بروزرسانی رکورد LOTO" });
  }
});

apiRouter.put("/loto-records/:id", (req: Request, res: Response) => {
  const parsed = lotoUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "اطلاعات بروزرسانی LOTO معتبر نیست",
    });
    return;
  }

  try {
    const updated = updateLotoRecord(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ ok: false, error: "رکورد LOTO مورد نظر یافت نشد" });
      return;
    }
    res.json({ ok: true, data: updated });
  } catch (err) {
    console.error("PUT /loto-records/:id error:", err);
    res.status(500).json({ ok: false, error: "خطا در بروزرسانی رکورد LOTO" });
  }
});

apiRouter.delete("/loto-records", (req: Request, res: Response) => {
  const id = String(req.query.id || req.body?.id || "").trim();
  if (!id) {
    res.status(400).json({ ok: false, error: "شناسه رکورد LOTO الزامی است" });
    return;
  }

  try {
    const deleted = deleteLotoRecord(id);
    if (!deleted) {
      res.status(404).json({ ok: false, error: "رکورد LOTO مورد نظر یافت نشد" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /loto-records error:", err);
    res.status(500).json({ ok: false, error: "خطا در حذف رکورد LOTO" });
  }
});

apiRouter.delete("/loto-records/:id", (req: Request, res: Response) => {
  try {
    const deleted = deleteLotoRecord(String(req.params.id));
    if (!deleted) {
      res.status(404).json({ ok: false, error: "رکورد LOTO مورد نظر یافت نشد" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("DELETE /loto-records/:id error:", err);
    res.status(500).json({ ok: false, error: "خطا در حذف رکورد LOTO" });
  }
});

// Personnel (shared list across apps)
apiRouter.get("/personnel", (_req: Request, res: Response) => {
  try {
    res.json({ ok: true, data: getPersonnelList() });
  } catch (err) {
    console.error("GET /personnel error:", err);
    res.status(500).json({ ok: false, error: "خطا در دریافت لیست پرسنل" });
  }
});

apiRouter.post("/personnel", (req: Request, res: Response) => {
  const parsed = personnelCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "اطلاعات پرسنل معتبر نیست",
    });
    return;
  }

  try {
    const created = createPersonnel(parsed.data);
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    console.error("POST /personnel error:", err);
    res.status(500).json({ ok: false, error: "خطا در ثبت اطلاعات پرسنل" });
  }
});

apiRouter.put("/personnel", (req: Request, res: Response) => {
  const arrayParsed = z.array(personnelCreateSchema).safeParse(req.body);
  if (arrayParsed.success) {
    try {
      syncPersonnelList(
        arrayParsed.data.map((p, idx) => ({
          ...p,
          id: p.id || `p_${Date.now()}_${idx}`,
          name: p.name,
          position: p.position || p.jobTitle || "کارشناس",
          personnelCode: p.personnelCode || p.code || "",
        })),
      );
      res.json({ ok: true, data: getPersonnelList() });
      return;
    } catch (err) {
      console.error("PUT /personnel (batch) error:", err);
      res.status(500).json({ ok: false, error: "خطا در بروزرسانی لیست پرسنل" });
      return;
    }
  }

  const singleParsed = personnelCreateSchema.safeParse(req.body);
  if (!singleParsed.success) {
    res.status(400).json({
      ok: false,
      error: singleParsed.error.issues[0]?.message || "اطلاعات پرسنل معتبر نیست",
    });
    return;
  }

  try {
    const saved = createPersonnel(singleParsed.data);
    res.json({ ok: true, data: saved });
  } catch (err) {
    console.error("PUT /personnel error:", err);
    res.status(500).json({ ok: false, error: "خطا در بروزرسانی پرسنل" });
  }
});

// Settings
apiRouter.get("/settings", (_req: Request, res: Response) => {
  try {
    res.json({ ok: true, data: getSettings() });
  } catch (err) {
    console.error("GET /settings error:", err);
    res.status(500).json({ ok: false, error: "خطا در دریافت تنظیمات سامانه" });
  }
});

const handleSettingsSave = (req: Request, res: Response) => {
  const parsed = settingsUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "تنظیمات ارسالی معتبر نیست",
    });
    return;
  }

  try {
    const updated = updateSettings(parsed.data as Record<string, unknown>);
    res.json({ ok: true, data: updated });
  } catch (err) {
    console.error("Save /settings error:", err);
    res.status(500).json({ ok: false, error: "خطا در ذخیره تنظیمات سامانه" });
  }
};

apiRouter.put("/settings", handleSettingsSave);
apiRouter.post("/settings", handleSettingsSave);

// Notifications
apiRouter.get("/notifications", (_req: Request, res: Response) => {
  try {
    res.json({ ok: true, data: getNotifications() });
  } catch (err) {
    console.error("GET /notifications error:", err);
    res.status(500).json({ ok: false, error: "خطا در دریافت اعلان‌ها" });
  }
});

apiRouter.post("/notifications", (req: Request, res: Response) => {
  const parsed = notificationCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "اطلاعات اعلان معتبر نیست",
    });
    return;
  }

  try {
    const created = createNotification(parsed.data);
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    console.error("POST /notifications error:", err);
    res.status(500).json({ ok: false, error: "خطا در ثبت اعلان" });
  }
});

const handleMarkNotificationRead = (req: Request, res: Response) => {
  try {
    const updated = markNotificationAsRead(String(req.params.id));
    if (!updated) {
      res.status(404).json({ ok: false, error: "اعلان مورد نظر یافت نشد" });
      return;
    }
    res.json({ ok: true, data: updated });
  } catch (err) {
    console.error("Mark notification read error:", err);
    res.status(500).json({ ok: false, error: "خطا در بروزرسانی وضعیت اعلان" });
  }
};

apiRouter.patch("/notifications/:id/read", handleMarkNotificationRead);
apiRouter.put("/notifications/:id/read", handleMarkNotificationRead);
apiRouter.post("/notifications/:id/read", handleMarkNotificationRead);

// 1-Click signed approval/rejection links (n8n / SMS)
const handleOneClickAction = (action: "approve" | "reject") => (req: Request, res: Response) => {
  const permitId = String(req.params.permitId || "");
  const token =
    String(req.query.token || "") || String(req.headers.authorization || "").replace("Bearer ", "");
  const { valid, roleTitle } = verifySignedToken(token, permitId);

  if (!valid && IS_PROD) {
    res.status(401).json({
      ok: false,
      error: "توکن امضای دیجیتال نامعتبر است یا منقضی شده است",
    });
    return;
  }

  const safePermitId = escapeHtml(permitId);
  const safeRole = escapeHtml(roleTitle || "مسئول مربوطه");
  const safeBase = escapeHtml(BASE_PATH || "");

  const isApprove = action === "approve";
  const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <title>${isApprove ? "تایید هوشمند پرمیت PTW" : "رد مجوز PTW"}</title>
    <style>
      body { font-family: Tahoma, sans-serif; background: #f4f6f8; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
      .card { background: white; padding: 2rem; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); text-align: center; max-width: 480px; }
      .icon { font-size: 48px; margin-bottom: 12px; }
      h2 { margin: 0 0 10px; color: #0f172a; }
      p { color: #475569; font-size: 14px; line-height: 1.6; }
      .btn { display: inline-block; margin-top: 15px; padding: 10px 20px; background: #0284c7; color: white; border-radius: 6px; text-decoration: none; font-weight: bold; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="icon">${isApprove ? "✅" : "❌"}</div>
      <h2>${isApprove ? "تایید هوشمند مجوز کار ثبت گردید" : "عدم تایید و رد مجوز ثبت گردید"}</h2>
      <p>${isApprove ? "تاییدیه" : "رد مجوز"} سمت <strong>${safeRole}</strong> برای پرمیت <code>${safePermitId}</code> ثبت شد.</p>
      <a href="${safeBase}/permits/${encodeURIComponent(permitId)}" class="btn">مشاهده مجوز در سامانه</a>
    </div>
  </body>
</html>`;

  res.status(200).type("html").send(html);
};

apiRouter.get("/v1/permits/:permitId/approve", handleOneClickAction("approve"));
apiRouter.post("/v1/permits/:permitId/approve", handleOneClickAction("approve"));
apiRouter.get("/v1/permits/:permitId/reject", handleOneClickAction("reject"));
apiRouter.post("/v1/permits/:permitId/reject", handleOneClickAction("reject"));

// Unmatched API routes return 404 JSON
apiRouter.use((_req: Request, res: Response) => {
  res.status(404).json({ ok: false, error: "مسیر API درخواستی یافت نشد" });
});

app.use(`${BASE_PATH}/api`, apiRouter);

if (BASE_PATH) {
  app.get("/", (_req: Request, res: Response) => {
    res.redirect(302, `${BASE_PATH}/`);
  });
  app.get(BASE_PATH, (req: Request, res: Response, next: NextFunction) => {
    const pathname = req.originalUrl.split("?")[0];
    if (pathname === BASE_PATH) {
      res.redirect(302, `${BASE_PATH}/`);
      return;
    }
    next();
  });
}

async function startServer() {
  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), "dist");
    const indexPath = path.join(distDir, "index.html");

    app.use(
      BASE_PATH || "/",
      express.static(distDir, {
        index: false,
        maxAge: "1d",
      }),
    );

    // SPA fallback for all non-API GET requests
    app.get("/{*splat}", (_req: Request, res: Response) => {
      if (!fs.existsSync(indexPath)) {
        res.status(500).send("Build output (dist/index.html) not found. Run npm run build first.");
        return;
      }
      res.sendFile(indexPath);
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });

    app.use(vite.middlewares);

    // Fallback to transformed index.html if Vite middleware passes through a non-API GET
    app.get("/{*splat}", async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (req.originalUrl.startsWith(`${BASE_PATH}/api`)) {
          return next();
        }
        const rootHtmlPath = path.resolve(process.cwd(), "index.html");
        const template = fs.readFileSync(rootHtmlPath, "utf-8");
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  // Global error handler — never expose internal database/stack errors
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error("Unhandled Express error:", err);
    if (res.headersSent) return;
    res.status(500).json({ ok: false, error: "خطای داخلی سرور رخ داد" });
  });

  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `[PTW Server] Listening on http://0.0.0.0:${PORT}${BASE_PATH || "/"} (${IS_PROD ? "production" : "development"})`,
    );
  });
}

void startServer();
