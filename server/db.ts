import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  INITIAL_LOTO_RECORDS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PERSONNEL,
  INITIAL_SETTINGS,
  INITIAL_WORK_PERMITS,
  type InitialLotoRecord,
  type InitialNotification,
} from "../src/data/initialData";
import type { LotoLock, Permit, Person, Settings } from "../src/lib/ptw/types";

export interface WorkPermitInput {
  id?: string;
  permitNumber?: string;
  number?: string;
  applicantId?: string | null;
  workType?: string;
  type?: Permit["type"];
  location: string;
  startDate?: string;
  startAt?: string;
  endDate?: string;
  endAt?: string;
  status?: Permit["status"];
  approverId?: string | null;
  riskLevel?: string | null;
  description?: string;
  safetyMeasures?: string | null;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface LotoRecordRecord {
  id: string;
  permitId: string;
  equipmentId: string;
  lockType: string;
  tagNumber: string;
  appliedBy: string;
  appliedAt: string;
  removedBy: string | null;
  removedAt: string | null;
  status: "active" | "released";
  panelOrValve?: string;
  energySources?: string[];
  isolationMethod?: string;
  zeroEnergyVerified?: boolean;
  releaseNote?: string;
  hseReleaseBy?: string;
}

export interface PersonnelRowRecord extends Person {
  id: string;
  code: string;
  name: string;
  unit: string;
  jobTitle: string;
}

export interface NotificationRecord {
  id: string;
  permitId: string | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

const DB_DIR = path.resolve(process.cwd(), ".data");
const DB_PATH = path.join(DB_DIR, "ptw.db");

let dbInstance: DatabaseSync | null = null;

function getDb(): DatabaseSync {
  if (!dbInstance) {
    throw new Error("Database has not been initialized. Call initDatabase() first.");
  }
  return dbInstance;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function ensureColumn(db: DatabaseSync, table: string, column: string, definition: string) {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!rows.some((r) => r.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function lotoRowToLock(row: {
  id: string;
  permitId: string;
  equipmentId: string;
  lockType: string | null;
  tagNumber: string | null;
  appliedBy: string | null;
  appliedAt: string | null;
  removedBy: string | null;
  removedAt: string | null;
  status: string;
  payload: string | null;
}): LotoLock {
  const extra = safeJsonParse<Partial<LotoLock>>(row.payload, {});
  return {
    id: row.id,
    equipment: row.equipmentId,
    panelOrValve: extra.panelOrValve ?? "",
    energySources: Array.isArray(extra.energySources) ? extra.energySources : [],
    isolationMethod: extra.isolationMethod ?? "",
    lockNumber: row.lockType ?? extra.lockNumber ?? "",
    tagNumber: row.tagNumber ?? extra.tagNumber ?? "",
    appliedBy: row.appliedBy ?? extra.appliedBy ?? "",
    appliedAt: row.appliedAt ?? extra.appliedAt ?? new Date().toISOString(),
    zeroEnergyVerified: Boolean(extra.zeroEnergyVerified),
    zeroEnergyBy: extra.zeroEnergyBy,
    released: row.status === "released" || Boolean(extra.released),
    releasedBy: row.removedBy ?? extra.releasedBy ?? undefined,
    releasedAt: row.removedAt ?? extra.releasedAt ?? undefined,
    releaseNote: extra.releaseNote,
    hseReleaseBy: extra.hseReleaseBy,
  };
}

function lotoRowToRecord(row: {
  id: string;
  permitId: string;
  equipmentId: string;
  lockType: string | null;
  tagNumber: string | null;
  appliedBy: string | null;
  appliedAt: string | null;
  removedBy: string | null;
  removedAt: string | null;
  status: string;
  payload: string | null;
}): LotoRecordRecord {
  const extra = safeJsonParse<Partial<InitialLotoRecord>>(row.payload, {});
  return {
    id: row.id,
    permitId: row.permitId,
    equipmentId: row.equipmentId,
    lockType: row.lockType ?? "",
    tagNumber: row.tagNumber ?? "",
    appliedBy: row.appliedBy ?? "",
    appliedAt: row.appliedAt ?? "",
    removedBy: row.removedBy ?? null,
    removedAt: row.removedAt ?? null,
    status: row.status === "released" ? "released" : "active",
    panelOrValve: extra.panelOrValve ?? "",
    energySources: Array.isArray(extra.energySources) ? extra.energySources : [],
    isolationMethod: extra.isolationMethod ?? "",
    zeroEnergyVerified: Boolean(extra.zeroEnergyVerified),
    releaseNote: extra.releaseNote,
    hseReleaseBy: extra.hseReleaseBy,
  };
}

function permitRowToPermit(
  row: {
    id: string;
    permitNumber: string;
    applicantId: string | null;
    workType: string;
    location: string;
    startDate: string;
    endDate: string;
    status: string;
    approverId: string | null;
    riskLevel: string | null;
    description: string | null;
    safetyMeasures: string | null;
    createdAt: string;
    updatedAt: string;
    payload: string | null;
  },
  lotoLocks: LotoLock[],
): Permit & {
  permitNumber: string;
  applicantId: string | null;
  workType: string;
  startDate: string;
  endDate: string;
  approverId: string | null;
  riskLevel: string | null;
  safetyMeasures: string | null;
} {
  const extra = safeJsonParse<Partial<Permit>>(row.payload, {});
  const mergedLocks =
    lotoLocks.length > 0 ? lotoLocks : Array.isArray(extra.lotoLocks) ? extra.lotoLocks : [];

  return {
    id: row.id,
    number: extra.number || row.permitNumber,
    type: (extra.type || row.workType || "hot") as Permit["type"],
    customTypeTitle: extra.customTypeTitle,
    status: (row.status || extra.status || "draft") as Permit["status"],
    unit: extra.unit || "",
    location: row.location || extra.location || "",
    description: row.description ?? extra.description ?? "",
    contractor: extra.contractor || "",
    workers: extra.workers || "",
    supervisorName: extra.supervisorName || row.applicantId || "",
    startAt: row.startDate || extra.startAt || row.createdAt,
    endAt: row.endDate || extra.endAt || row.createdAt,
    hazards: Array.isArray(extra.hazards) ? extra.hazards : [],
    controls: Array.isArray(extra.controls) ? extra.controls : [],
    ppe: Array.isArray(extra.ppe) ? extra.ppe : [],
    gasReadings: Array.isArray(extra.gasReadings) ? extra.gasReadings : [],
    specialConditions: extra.specialConditions || "",
    notes: extra.notes || "",
    hasLoto: typeof extra.hasLoto === "boolean" ? extra.hasLoto : mergedLocks.length > 0,
    lotoLocks: mergedLocks,
    workflow: Array.isArray(extra.workflow) ? extra.workflow : [],
    signatures: Array.isArray(extra.signatures) ? extra.signatures : [],
    approvals: Array.isArray(extra.approvals) ? extra.approvals : [],
    currentStepIndex: typeof extra.currentStepIndex === "number" ? extra.currentStepIndex : 0,
    extensions: Array.isArray(extra.extensions) ? extra.extensions : [],
    suspension: extra.suspension,
    cancellation: extra.cancellation,
    closure: extra.closure,
    events: Array.isArray(extra.events) ? extra.events : [],
    createdBy: extra.createdBy || row.applicantId || "کاربر سامانه",
    createdAt: row.createdAt || extra.createdAt || new Date().toISOString(),
    updatedAt: row.updatedAt || extra.updatedAt || new Date().toISOString(),
    // Canonical SQL columns preserved on serialized object too
    permitNumber: row.permitNumber,
    applicantId: row.applicantId,
    workType: row.workType,
    startDate: row.startDate,
    endDate: row.endDate,
    approverId: row.approverId,
    riskLevel: row.riskLevel,
    safetyMeasures: row.safetyMeasures,
  };
}

function normalizeWorkPermitPayload(data: WorkPermitInput, existing?: Permit | null) {
  const now = new Date().toISOString();
  const id = String(data.id || existing?.id || `ptw-${Date.now()}`);
  const permitNumber = String(
    data.permitNumber || data.number || existing?.number || `PTW-${Date.now()}`,
  );
  const workType = String(data.workType || data.type || existing?.type || "hot");
  const location = String(data.location || existing?.location || "");
  const startDate = String(data.startDate || data.startAt || existing?.startAt || now);
  const endDate = String(data.endDate || data.endAt || existing?.endAt || now);
  const status = String(data.status || existing?.status || "draft");
  const description = String(data.description ?? existing?.description ?? "");
  const applicantId =
    (data.applicantId as string | null | undefined) ??
    (data.createdBy as string | undefined) ??
    existing?.createdBy ??
    null;

  const signatures = Array.isArray(data.signatures)
    ? data.signatures
    : (existing?.signatures ?? []);
  const lastApprover = signatures.length > 0 ? signatures[signatures.length - 1]?.name : null;
  const approverId = (data.approverId as string | null | undefined) ?? lastApprover ?? null;

  const hazards = Array.isArray(data.hazards) ? data.hazards : (existing?.hazards ?? []);
  const riskLevel =
    (data.riskLevel as string | null | undefined) ??
    (hazards.filter((h) => h?.value === "yes").length >= 3 ? "high" : "medium");

  const ppe = Array.isArray(data.ppe) ? data.ppe : (existing?.ppe ?? []);
  const controls = Array.isArray(data.controls) ? data.controls : (existing?.controls ?? []);
  const safetyMeasures =
    (data.safetyMeasures as string | null | undefined) ?? JSON.stringify({ controls, ppe });

  const createdAt = String(data.createdAt || existing?.createdAt || now);
  const updatedAt = String(data.updatedAt || now);

  const lotoLocks: LotoLock[] = Array.isArray(data.lotoLocks)
    ? (data.lotoLocks as LotoLock[])
    : (existing?.lotoLocks ?? []);

  const mergedPayload: Permit = {
    ...(existing || ({} as Permit)),
    ...(data as Partial<Permit>),
    id,
    number: permitNumber,
    type: workType as Permit["type"],
    status: status as Permit["status"],
    location,
    description,
    startAt: startDate,
    endAt: endDate,
    hazards,
    controls,
    ppe,
    lotoLocks,
    hasLoto:
      typeof data.hasLoto === "boolean"
        ? data.hasLoto
        : (existing?.hasLoto ?? lotoLocks.length > 0),
    signatures,
    createdAt,
    updatedAt,
  };

  return {
    id,
    permitNumber,
    applicantId,
    workType,
    location,
    startDate,
    endDate,
    status,
    approverId,
    riskLevel,
    description,
    safetyMeasures,
    createdAt,
    updatedAt,
    lotoLocks,
    payloadJson: JSON.stringify(mergedPayload),
  };
}

function syncLotoRecordsForPermit(db: DatabaseSync, permitId: string, locks: LotoLock[]) {
  const existingRows = db
    .prepare("SELECT id FROM loto_records WHERE permitId = ?")
    .all(permitId) as Array<{ id: string }>;
  const nextIds = new Set(locks.map((l) => l.id));

  const deleteStmt = db.prepare("DELETE FROM loto_records WHERE id = ?");
  for (const row of existingRows) {
    if (!nextIds.has(row.id)) {
      deleteStmt.run(row.id);
    }
  }

  const upsertStmt = db.prepare(`
    INSERT INTO loto_records (
      id, permitId, equipmentId, lockType, tagNumber, appliedBy, appliedAt, removedBy, removedAt, status, payload
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      permitId = excluded.permitId,
      equipmentId = excluded.equipmentId,
      lockType = excluded.lockType,
      tagNumber = excluded.tagNumber,
      appliedBy = excluded.appliedBy,
      appliedAt = excluded.appliedAt,
      removedBy = excluded.removedBy,
      removedAt = excluded.removedAt,
      status = excluded.status,
      payload = excluded.payload
  `);

  for (const lock of locks) {
    const status = lock.released ? "released" : "active";
    const payload = JSON.stringify({
      panelOrValve: lock.panelOrValve || "",
      energySources: Array.isArray(lock.energySources) ? lock.energySources : [],
      isolationMethod: lock.isolationMethod || "",
      zeroEnergyVerified: Boolean(lock.zeroEnergyVerified),
      zeroEnergyBy: lock.zeroEnergyBy,
      releaseNote: lock.releaseNote,
      hseReleaseBy: lock.hseReleaseBy,
    });
    upsertStmt.run(
      lock.id,
      permitId,
      lock.equipment || "تجهیز نامشخص",
      lock.lockNumber || "",
      lock.tagNumber || "",
      lock.appliedBy || "",
      lock.appliedAt || new Date().toISOString(),
      lock.releasedBy ?? null,
      lock.releasedAt ?? null,
      status,
      payload,
    );
  }
}

function seedInitialData(db: DatabaseSync) {
  db.exec("BEGIN");
  try {
    const insertPermit = db.prepare(`
      INSERT INTO work_permits (
        id, permitNumber, applicantId, workType, location, startDate, endDate,
        status, approverId, riskLevel, description, safetyMeasures, createdAt, updatedAt, payload
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of INITIAL_WORK_PERMITS) {
      const normalized = normalizeWorkPermitPayload(p as unknown as WorkPermitInput);
      insertPermit.run(
        normalized.id,
        normalized.permitNumber,
        normalized.applicantId,
        normalized.workType,
        normalized.location,
        normalized.startDate,
        normalized.endDate,
        normalized.status,
        normalized.approverId,
        normalized.riskLevel,
        normalized.description,
        normalized.safetyMeasures,
        normalized.createdAt,
        normalized.updatedAt,
        normalized.payloadJson,
      );
    }

    const insertLoto = db.prepare(`
      INSERT INTO loto_records (
        id, permitId, equipmentId, lockType, tagNumber, appliedBy, appliedAt, removedBy, removedAt, status, payload
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const l of INITIAL_LOTO_RECORDS) {
      insertLoto.run(
        l.id,
        l.permitId,
        l.equipmentId,
        l.lockType,
        l.tagNumber,
        l.appliedBy,
        l.appliedAt,
        l.removedBy,
        l.removedAt,
        l.status,
        JSON.stringify({
          panelOrValve: l.panelOrValve,
          energySources: l.energySources,
          isolationMethod: l.isolationMethod,
          zeroEnergyVerified: l.zeroEnergyVerified,
          releaseNote: l.releaseNote,
          hseReleaseBy: l.hseReleaseBy,
        }),
      );
    }

    const insertPersonnel = db.prepare(`
      INSERT INTO personnel (id, code, name, unit, jobTitle, payload)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const person of INITIAL_PERSONNEL) {
      const id = person.id || `p_${Date.now()}`;
      insertPersonnel.run(
        id,
        person.personnelCode || "",
        person.name,
        person.signatureRole || "HSE",
        person.position,
        JSON.stringify({ ...person, id }),
      );
    }

    const insertSetting = db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
    `);
    for (const [key, val] of Object.entries(INITIAL_SETTINGS)) {
      insertSetting.run(key, JSON.stringify(val));
    }
    insertSetting.run("settingsUpdatedAt", JSON.stringify(new Date().toISOString()));

    const insertNotif = db.prepare(`
      INSERT INTO notifications (id, permitId, title, message, isRead, createdAt)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const n of INITIAL_NOTIFICATIONS) {
      insertNotif.run(n.id, n.permitId, n.title, n.message, n.isRead ? 1 : 0, n.createdAt);
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function initDatabase(): DatabaseSync {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(DB_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS work_permits (
      id TEXT PRIMARY KEY,
      permitNumber TEXT NOT NULL,
      applicantId TEXT,
      workType TEXT NOT NULL,
      location TEXT NOT NULL,
      startDate TEXT NOT NULL,
      endDate TEXT NOT NULL,
      status TEXT NOT NULL,
      approverId TEXT,
      riskLevel TEXT,
      description TEXT,
      safetyMeasures TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      payload TEXT
    );

    CREATE TABLE IF NOT EXISTS loto_records (
      id TEXT PRIMARY KEY,
      permitId TEXT NOT NULL,
      equipmentId TEXT NOT NULL,
      lockType TEXT,
      tagNumber TEXT,
      appliedBy TEXT,
      appliedAt TEXT,
      removedBy TEXT,
      removedAt TEXT,
      status TEXT NOT NULL,
      payload TEXT
    );

    CREATE TABLE IF NOT EXISTS personnel (
      id TEXT PRIMARY KEY,
      code TEXT,
      name TEXT NOT NULL,
      unit TEXT,
      jobTitle TEXT,
      payload TEXT
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      permitId TEXT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      isRead INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    );
  `);

  ensureColumn(db, "work_permits", "payload", "TEXT");
  ensureColumn(db, "loto_records", "payload", "TEXT");
  ensureColumn(db, "personnel", "payload", "TEXT");

  const permitCount = db.prepare("SELECT COUNT(*) AS count FROM work_permits").get() as {
    count: number;
  };
  const settingsCount = db.prepare("SELECT COUNT(*) AS count FROM settings").get() as {
    count: number;
  };

  if (permitCount.count === 0 && settingsCount.count === 0) {
    seedInitialData(db);
  }

  dbInstance = db;
  return db;
}

export function getAllWorkPermits() {
  const db = getDb();
  const permitRows = db
    .prepare("SELECT * FROM work_permits ORDER BY createdAt DESC")
    .all() as Array<Parameters<typeof permitRowToPermit>[0]>;
  const lotoRows = db.prepare("SELECT * FROM loto_records").all() as Array<
    Parameters<typeof lotoRowToLock>[0]
  >;

  const locksByPermit = new Map<string, LotoLock[]>();
  for (const row of lotoRows) {
    const arr = locksByPermit.get(row.permitId) || [];
    arr.push(lotoRowToLock(row));
    locksByPermit.set(row.permitId, arr);
  }

  return permitRows.map((row) => permitRowToPermit(row, locksByPermit.get(row.id) || []));
}

export function getWorkPermitById(id: string) {
  const db = getDb();
  const row = db.prepare("SELECT * FROM work_permits WHERE id = ?").get(id) as
    Parameters<typeof permitRowToPermit>[0] | undefined;
  if (!row) return null;

  const lotoRows = db.prepare("SELECT * FROM loto_records WHERE permitId = ?").all(id) as Array<
    Parameters<typeof lotoRowToLock>[0]
  >;
  return permitRowToPermit(
    row,
    lotoRows.map((r) => lotoRowToLock(r)),
  );
}

export function createWorkPermit(data: WorkPermitInput) {
  const db = getDb();
  const normalized = normalizeWorkPermitPayload(data, null);

  db.exec("BEGIN");
  try {
    db.prepare(
      `
      INSERT INTO work_permits (
        id, permitNumber, applicantId, workType, location, startDate, endDate,
        status, approverId, riskLevel, description, safetyMeasures, createdAt, updatedAt, payload
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    ).run(
      normalized.id,
      normalized.permitNumber,
      normalized.applicantId,
      normalized.workType,
      normalized.location,
      normalized.startDate,
      normalized.endDate,
      normalized.status,
      normalized.approverId,
      normalized.riskLevel,
      normalized.description,
      normalized.safetyMeasures,
      normalized.createdAt,
      normalized.updatedAt,
      normalized.payloadJson,
    );

    if (normalized.lotoLocks.length > 0) {
      syncLotoRecordsForPermit(db, normalized.id, normalized.lotoLocks);
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return getWorkPermitById(normalized.id);
}

export function updateWorkPermit(id: string, data: Partial<WorkPermitInput>) {
  const db = getDb();
  const existing = getWorkPermitById(id);
  if (!existing) return null;

  const normalized = normalizeWorkPermitPayload({ ...data, id } as WorkPermitInput, existing);

  db.exec("BEGIN");
  try {
    db.prepare(
      `
      UPDATE work_permits SET
        permitNumber = ?,
        applicantId = ?,
        workType = ?,
        location = ?,
        startDate = ?,
        endDate = ?,
        status = ?,
        approverId = ?,
        riskLevel = ?,
        description = ?,
        safetyMeasures = ?,
        updatedAt = ?,
        payload = ?
      WHERE id = ?
    `,
    ).run(
      normalized.permitNumber,
      normalized.applicantId,
      normalized.workType,
      normalized.location,
      normalized.startDate,
      normalized.endDate,
      normalized.status,
      normalized.approverId,
      normalized.riskLevel,
      normalized.description,
      normalized.safetyMeasures,
      normalized.updatedAt,
      normalized.payloadJson,
      id,
    );

    if ("lotoLocks" in data || "hasLoto" in data) {
      syncLotoRecordsForPermit(db, id, normalized.lotoLocks);
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return getWorkPermitById(id);
}

export function deleteWorkPermit(id: string): boolean {
  const db = getDb();
  db.exec("BEGIN");
  try {
    db.prepare("DELETE FROM loto_records WHERE permitId = ?").run(id);
    db.prepare("DELETE FROM notifications WHERE permitId = ?").run(id);
    const result = db.prepare("DELETE FROM work_permits WHERE id = ?").run(id);
    db.exec("COMMIT");
    return Number(result.changes) > 0;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function bulkDeleteWorkPermits(ids: string[]): number {
  if (!ids.length) return 0;
  const db = getDb();
  db.exec("BEGIN");
  try {
    const delLoto = db.prepare("DELETE FROM loto_records WHERE permitId = ?");
    const delNotif = db.prepare("DELETE FROM notifications WHERE permitId = ?");
    const delPermit = db.prepare("DELETE FROM work_permits WHERE id = ?");
    let deleted = 0;
    for (const id of ids) {
      delLoto.run(id);
      delNotif.run(id);
      const res = delPermit.run(id);
      deleted += Number(res.changes);
    }
    db.exec("COMMIT");
    return deleted;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function getAllLotoRecords(): LotoRecordRecord[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM loto_records ORDER BY appliedAt DESC").all() as Array<
    Parameters<typeof lotoRowToRecord>[0]
  >;
  return rows.map((row) => lotoRowToRecord(row));
}

export function createLotoRecord(
  data: Partial<LotoRecordRecord> & { equipmentId?: string; equipment?: string },
) {
  const db = getDb();
  const id = String(data.id || `loto-${Date.now()}`);
  const permitId = String(data.permitId || "standalone");
  const equipmentId = String(data.equipmentId || (data as Record<string, unknown>).equipment || "");
  const lockType = String(data.lockType || (data as Record<string, unknown>).lockNumber || "");
  const tagNumber = String(data.tagNumber || "");
  const appliedBy = String(data.appliedBy || "");
  const appliedAt = String(data.appliedAt || new Date().toISOString());
  const status = data.status === "released" ? "released" : "active";
  const removedBy = status === "released" ? (data.removedBy ?? null) : null;
  const removedAt = status === "released" ? (data.removedAt ?? new Date().toISOString()) : null;

  const payload = JSON.stringify({
    panelOrValve: data.panelOrValve || "",
    energySources: Array.isArray(data.energySources) ? data.energySources : [],
    isolationMethod: data.isolationMethod || "",
    zeroEnergyVerified: Boolean(data.zeroEnergyVerified),
    releaseNote: data.releaseNote,
    hseReleaseBy: data.hseReleaseBy,
  });

  db.prepare(
    `
    INSERT INTO loto_records (
      id, permitId, equipmentId, lockType, tagNumber, appliedBy, appliedAt, removedBy, removedAt, status, payload
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    id,
    permitId,
    equipmentId,
    lockType,
    tagNumber,
    appliedBy,
    appliedAt,
    removedBy,
    removedAt,
    status,
    payload,
  );

  const row = db.prepare("SELECT * FROM loto_records WHERE id = ?").get(id) as Parameters<
    typeof lotoRowToRecord
  >[0];
  return lotoRowToRecord(row);
}

export function updateLotoRecord(id: string, data: Partial<LotoRecordRecord>) {
  const db = getDb();
  const existingRow = db.prepare("SELECT * FROM loto_records WHERE id = ?").get(id) as
    Parameters<typeof lotoRowToRecord>[0] | undefined;
  if (!existingRow) return null;

  const existing = lotoRowToRecord(existingRow);
  const status = data.status ?? existing.status;
  const removedBy =
    status === "released" ? (data.removedBy ?? existing.removedBy ?? "مسئول") : null;
  const removedAt =
    status === "released"
      ? (data.removedAt ?? existing.removedAt ?? new Date().toISOString())
      : null;

  const payload = JSON.stringify({
    panelOrValve: data.panelOrValve ?? existing.panelOrValve ?? "",
    energySources: data.energySources ?? existing.energySources ?? [],
    isolationMethod: data.isolationMethod ?? existing.isolationMethod ?? "",
    zeroEnergyVerified: data.zeroEnergyVerified ?? existing.zeroEnergyVerified ?? false,
    releaseNote: data.releaseNote ?? existing.releaseNote,
    hseReleaseBy: data.hseReleaseBy ?? existing.hseReleaseBy,
  });

  db.prepare(
    `
    UPDATE loto_records SET
      permitId = ?,
      equipmentId = ?,
      lockType = ?,
      tagNumber = ?,
      appliedBy = ?,
      appliedAt = ?,
      removedBy = ?,
      removedAt = ?,
      status = ?,
      payload = ?
    WHERE id = ?
  `,
  ).run(
    data.permitId ?? existing.permitId,
    data.equipmentId ?? existing.equipmentId,
    data.lockType ?? existing.lockType,
    data.tagNumber ?? existing.tagNumber,
    data.appliedBy ?? existing.appliedBy,
    data.appliedAt ?? existing.appliedAt,
    removedBy,
    removedAt,
    status,
    payload,
    id,
  );

  const row = db.prepare("SELECT * FROM loto_records WHERE id = ?").get(id) as Parameters<
    typeof lotoRowToRecord
  >[0];
  return lotoRowToRecord(row);
}

export function deleteLotoRecord(id: string): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM loto_records WHERE id = ?").run(id);
  return Number(result.changes) > 0;
}

export function getPersonnelList(): PersonnelRowRecord[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM personnel ORDER BY rowid ASC").all() as Array<{
    id: string;
    code: string | null;
    name: string;
    unit: string | null;
    jobTitle: string | null;
    payload: string | null;
  }>;

  return rows.map((row) => {
    const extra = safeJsonParse<Partial<Person>>(row.payload, {});
    return {
      ...extra,
      id: row.id,
      code: row.code || extra.personnelCode || "",
      personnelCode: extra.personnelCode || row.code || "",
      name: row.name || extra.name || "",
      unit: row.unit || extra.signatureRole || "",
      jobTitle: row.jobTitle || extra.position || "",
      position: extra.position || row.jobTitle || "",
    };
  });
}

export function createPersonnel(
  data: Partial<Person> & { code?: string; unit?: string; jobTitle?: string },
): PersonnelRowRecord {
  const db = getDb();
  const id = String(data.id || `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const code = String(data.code || data.personnelCode || "");
  const name = String(data.name || "کاربر جدید");
  const jobTitle = String(data.jobTitle || data.position || "کارشناس");
  const unit = String(data.unit || data.signatureRole || "");

  const fullPerson: Person = {
    ...data,
    id,
    name,
    position: jobTitle,
    personnelCode: code,
    signatureRole: data.signatureRole || jobTitle,
    roleType: data.roleType || "both",
    canRequestPermit: data.canRequestPermit ?? true,
    canSign: data.canSign ?? true,
  };

  db.prepare(
    `
    INSERT INTO personnel (id, code, name, unit, jobTitle, payload)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      code = excluded.code,
      name = excluded.name,
      unit = excluded.unit,
      jobTitle = excluded.jobTitle,
      payload = excluded.payload
  `,
  ).run(id, code, name, unit, jobTitle, JSON.stringify(fullPerson));

  const row = db.prepare("SELECT * FROM personnel WHERE id = ?").get(id) as {
    id: string;
    code: string | null;
    name: string;
    unit: string | null;
    jobTitle: string | null;
    payload: string | null;
  };
  const extra = safeJsonParse<Partial<Person>>(row.payload, {});
  return {
    ...extra,
    id: row.id,
    code: row.code || "",
    personnelCode: extra.personnelCode || row.code || "",
    name: row.name,
    unit: row.unit || "",
    jobTitle: row.jobTitle || "",
    position: extra.position || row.jobTitle || "",
  };
}

export function syncPersonnelList(people: Person[]) {
  const db = getDb();
  db.exec("BEGIN");
  try {
    db.prepare("DELETE FROM personnel").run();
    const stmt = db.prepare(`
      INSERT INTO personnel (id, code, name, unit, jobTitle, payload)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    people.forEach((person, idx) => {
      const id = person.id || `p_${Date.now()}_${idx}`;
      stmt.run(
        id,
        person.personnelCode || "",
        person.name,
        person.signatureRole || "",
        person.position,
        JSON.stringify({ ...person, id }),
      );
    });
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function getSettings(): Settings & { settingsUpdatedAt?: string } {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM settings").all() as Array<{
    key: string;
    value: string;
  }>;

  const map: Record<string, unknown> = {};
  for (const r of rows) {
    map[r.key] = safeJsonParse<unknown>(r.value, r.value);
  }

  const personnel = getPersonnelList();
  const people: Person[] =
    personnel.length > 0
      ? personnel
      : Array.isArray(map.people)
        ? (map.people as Person[])
        : INITIAL_SETTINGS.people;

  return {
    ...INITIAL_SETTINGS,
    ...(map as Partial<Settings>),
    people,
    units:
      Array.isArray(map.units) && map.units.length > 0
        ? (map.units as string[])
        : INITIAL_SETTINGS.units,
    workflow:
      Array.isArray(map.workflow) && map.workflow.length > 0
        ? (map.workflow as Settings["workflow"])
        : INITIAL_SETTINGS.workflow,
    currentUser: {
      ...INITIAL_SETTINGS.currentUser,
      ...((map.currentUser as Partial<Settings["currentUser"]>) || {}),
    },
    otpConfig: {
      ...INITIAL_SETTINGS.otpConfig!,
      ...((map.otpConfig as Partial<NonNullable<Settings["otpConfig"]>>) || {}),
    },
    authConfig: {
      ...INITIAL_SETTINGS.authConfig!,
      ...((map.authConfig as Partial<NonNullable<Settings["authConfig"]>>) || {}),
    },
    smsIr: {
      ...INITIAL_SETTINGS.smsIr!,
      ...((map.smsIr as Partial<NonNullable<Settings["smsIr"]>>) || {}),
    },
    settingsUpdatedAt:
      typeof map.settingsUpdatedAt === "string" ? map.settingsUpdatedAt : undefined,
  };
}

export function updateSettings(data: Partial<Settings> & { settingsUpdatedAt?: string }) {
  const db = getDb();
  const current = getSettings();
  const merged: Settings & { settingsUpdatedAt?: string } = {
    ...current,
    ...data,
    settingsUpdatedAt: new Date().toISOString(),
  };

  db.exec("BEGIN");
  try {
    const upsert = db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `);

    for (const [key, val] of Object.entries(merged)) {
      if (val !== undefined) {
        upsert.run(key, JSON.stringify(val));
      }
    }

    if (Array.isArray(data.people)) {
      db.prepare("DELETE FROM personnel").run();
      const stmt = db.prepare(`
        INSERT INTO personnel (id, code, name, unit, jobTitle, payload)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      data.people.forEach((person, idx) => {
        const id = person.id || `p_${Date.now()}_${idx}`;
        stmt.run(
          id,
          person.personnelCode || "",
          person.name,
          person.signatureRole || "",
          person.position,
          JSON.stringify({ ...person, id }),
        );
      });
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return getSettings();
}

export function getNotifications(): NotificationRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM notifications ORDER BY createdAt DESC LIMIT 100")
    .all() as Array<{
    id: string;
    permitId: string | null;
    title: string;
    message: string;
    isRead: number;
    createdAt: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    permitId: r.permitId ?? null,
    title: r.title,
    message: r.message,
    isRead: Boolean(r.isRead),
    createdAt: r.createdAt,
  }));
}

export function createNotification(data: {
  id?: string;
  permitId?: string | null;
  title: string;
  message: string;
  isRead?: boolean;
  createdAt?: string;
}): NotificationRecord {
  const db = getDb();
  const id = data.id || `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const permitId = data.permitId ?? null;
  const createdAt = data.createdAt || new Date().toISOString();
  const isRead = data.isRead ? 1 : 0;

  db.prepare(
    `
    INSERT INTO notifications (id, permitId, title, message, isRead, createdAt)
    VALUES (?, ?, ?, ?, ?, ?)
  `,
  ).run(id, permitId, data.title, data.message, isRead, createdAt);

  return {
    id,
    permitId,
    title: data.title,
    message: data.message,
    isRead: Boolean(isRead),
    createdAt,
  };
}

export function markNotificationAsRead(id: string): NotificationRecord | null {
  const db = getDb();
  const result = db.prepare("UPDATE notifications SET isRead = 1 WHERE id = ?").run(id);
  if (Number(result.changes) === 0) return null;

  const row = db.prepare("SELECT * FROM notifications WHERE id = ?").get(id) as
    | {
        id: string;
        permitId: string | null;
        title: string;
        message: string;
        isRead: number;
        createdAt: string;
      }
    | undefined;
  if (!row) return null;

  return {
    id: row.id,
    permitId: row.permitId ?? null,
    title: row.title,
    message: row.message,
    isRead: Boolean(row.isRead),
    createdAt: row.createdAt,
  };
}

export function resetDatabaseToInitial() {
  const db = getDb();
  db.exec("BEGIN");
  try {
    db.prepare("DELETE FROM loto_records").run();
    db.prepare("DELETE FROM notifications").run();
    db.prepare("DELETE FROM work_permits").run();
    db.prepare("DELETE FROM personnel").run();
    db.prepare("DELETE FROM settings").run();
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  seedInitialData(db);
  return {
    workPermits: getAllWorkPermits(),
    lotoRecords: getAllLotoRecords(),
    personnel: getPersonnelList(),
    settings: getSettings(),
    notifications: getNotifications(),
  };
}

export function getDatabaseStats() {
  const db = getDb();
  const permits = (db.prepare("SELECT COUNT(*) AS c FROM work_permits").get() as { c: number }).c;
  const loto = (db.prepare("SELECT COUNT(*) AS c FROM loto_records").get() as { c: number }).c;
  const personnel = (db.prepare("SELECT COUNT(*) AS c FROM personnel").get() as { c: number }).c;
  const notifications = (
    db.prepare("SELECT COUNT(*) AS c FROM notifications").get() as { c: number }
  ).c;
  const settings = (db.prepare("SELECT COUNT(*) AS c FROM settings").get() as { c: number }).c;

  return {
    workPermits: permits,
    lotoRecords: loto,
    personnel,
    notifications,
    settings,
  };
}
