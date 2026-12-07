import type { MessengerChannel, Person, PersonnelRoleType } from "./types";

/**
 * ایجاد فایل قالب نمونه اکسل (CSV) برای ورود پرسنل مجاز
 */
export function generatePersonnelTemplateCsv(): string {
  const headers = [
    "کد پرسنلی",
    "کد ملی",
    "نام و نام خانوادگی",
    "سمت سازمانی",
    "نوع دسترسی (requester/approver/both/admin)",
    "شماره همراه",
    "نام کاربری",
    "کلمه عبور",
    "کد PIN",
    "عنوان نقش امضا",
  ];

  const sampleRows = [
    [
      "1001",
      "0012345671",
      "مهندس احمدی",
      "کارشناس ایمنی و بهداشت حرفه‌ای (HSE)",
      "both",
      "09121112233",
      "hse_user",
      "123",
      "1234",
      "کارشناس ایمنی (HSE)",
    ],
    [
      "1002",
      "0012345672",
      "مهندس حسینی",
      "مدیر کارخانه / مدیر فنی",
      "approver",
      "09122223344",
      "manager",
      "123",
      "4321",
      "مدیر کارخانه / مدیر فنی",
    ],
    [
      "1003",
      "0012345673",
      "مهندس رضایی",
      "سرپرست بهره‌برداری",
      "both",
      "09123334455",
      "area_owner",
      "123",
      "1122",
      "سرپرست بهره‌برداری / متولی منطقه",
    ],
    [
      "1004",
      "0012345674",
      "مهندس محمدی",
      "سرپرست برق و تعمیرات LOTO",
      "approver",
      "09124445566",
      "electrical",
      "123",
      "9988",
      "سرپرست برق و ایزولاسیون",
    ],
    [
      "1005",
      "0012345675",
      "استاد کریمی",
      "سرپرست پیمانکار / مجری کار",
      "requester",
      "09125556677",
      "executor",
      "123",
      "5566",
      "مجری / پیمانکار",
    ],
  ];

  const lines = [
    headers.join(","),
    ...sampleRows.map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")),
  ];

  return "\uFEFF" + lines.join("\r\n");
}

/**
 * خروجی لیست پرسنل موجود به صورت فایل اکسل (CSV)
 */
export function exportPersonnelToCsv(people: Person[]): void {
  const headers = [
    "کد پرسنلی",
    "کد ملی",
    "نام و نام خانوادگی",
    "سمت سازمانی",
    "نوع دسترسی",
    "حق درخواست مجوز",
    "حق امضا و تایید",
    "شماره همراه",
    "نام کاربری",
    "کد PIN",
    "عنوان نقش امضا",
  ];

  const rows = (people || []).map((p) => [
    p.personnelCode || "",
    p.nationalId || "",
    p.name || "",
    p.position || "",
    p.roleType || (p.canSign ? (p.canRequestPermit ? "both" : "approver") : "requester"),
    p.canRequestPermit ? "بله" : "خیر",
    p.canSign ? "بله" : "خیر",
    p.phone || "",
    p.username || "",
    p.pin || "",
    p.signatureRole || p.position || "",
  ]);

  const lines = [
    headers.join(","),
    ...rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")),
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ptw-personnel-list-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * تجزیه فایل اکسل / CSV یا JSON پرسنل
 */
export function parsePersonnelImportFile(content: string): Person[] {
  const trimmed = content.trim();
  if (!trimmed) return [];

  // بررسی فرمت JSON
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown> | Record<string, unknown>[];
      const list = Array.isArray(parsed)
        ? parsed
        : ((parsed.people || parsed.personnel || []) as Record<string, unknown>[]);
      return list.map((item, idx) => normalizePersonObject(item, idx));
    } catch {
      // ignore, proceed to CSV parsing
    }
  }

  // تجزیه خطوط CSV
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const firstLine = lines[0];
  const isHeader =
    firstLine.includes("کد") ||
    firstLine.includes("نام") ||
    firstLine.includes("code") ||
    firstLine.includes("name");

  const dataLines = isHeader ? lines.slice(1) : lines;
  const result: Person[] = [];

  for (let i = 0; i < dataLines.length; i++) {
    const rawLine = dataLines[i];
    const columns = parseCsvLine(rawLine);
    if (columns.length === 0) continue;

    // ستون‌ها: کد پرسنلی [0]، کد ملی [1]، نام [2]، سمت [3]، نوع نقش [4]، شماره همراه [5]، نام کاربری [6]، کلمه عبور [7]، پین [8]، نقش امضا [9]
    const personnelCode = columns[0]?.trim() || "";
    const nationalId = columns[1]?.trim() || "";
    const name = columns[2]?.trim() || columns[0]?.trim() || `کاربر ${i + 1}`;
    const position = columns[3]?.trim() || "پرسنل مجاز";
    const roleRaw = columns[4]?.trim().toLowerCase() || "";

    let roleType: PersonnelRoleType = "both";
    if (
      roleRaw.includes("requester") ||
      roleRaw.includes("متقاضی") ||
      roleRaw.includes("درخواست")
    ) {
      roleType = "requester";
    } else if (
      roleRaw.includes("approver") ||
      roleRaw.includes("تایید") ||
      roleRaw.includes("امضا")
    ) {
      roleType = "approver";
    } else if (roleRaw.includes("admin") || roleRaw.includes("مدیر ارشد")) {
      roleType = "admin";
    }

    const phone = columns[5]?.trim() || "";
    const username = columns[6]?.trim() || personnelCode || `user_${i + 1}`;
    const password = columns[7]?.trim() || "123";
    const pin = columns[8]?.trim() || "1234";
    const signatureRole = columns[9]?.trim() || position;

    result.push({
      id: `p_${Date.now()}_${i}`,
      personnelCode,
      nationalId,
      name,
      position,
      roleType,
      canRequestPermit: roleType === "requester" || roleType === "both" || roleType === "admin",
      canSign: roleType === "approver" || roleType === "both" || roleType === "admin",
      signatureRole,
      phone,
      username,
      password,
      pin,
      preferredMessenger: "eitaa",
      messengerType: "eitaa",
      messengerTarget: phone,
    });
  }

  return result;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((char === "," || char === "\t" || char === ";") && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizePersonObject(raw: Record<string, unknown>, idx: number): Person {
  const personnelCode = String(raw.personnelCode || raw.code || raw["کد_پرسنلی"] || "").trim();
  const nationalId = String(raw.nationalId || raw.nationalCode || raw["کد_ملی"] || "").trim();
  const name = String(raw.name || raw["نام"] || `پرسنل ${idx + 1}`).trim();
  const position = String(raw.position || raw["سمت"] || "مسئول").trim();
  const roleType = (raw.roleType || raw.role || "both") as PersonnelRoleType;

  return {
    id: (raw.id as string) || `p_${Date.now()}_${idx}`,
    personnelCode,
    nationalId,
    name,
    position,
    roleType,
    canRequestPermit:
      typeof raw.canRequestPermit === "boolean"
        ? raw.canRequestPermit
        : roleType === "requester" || roleType === "both" || roleType === "admin",
    canSign:
      typeof raw.canSign === "boolean"
        ? raw.canSign
        : roleType === "approver" || roleType === "both" || roleType === "admin",
    signatureRole: (raw.signatureRole as string) || position,
    phone: String(raw.phone || raw.mobile || "").trim(),
    username: String(raw.username || personnelCode || `user_${idx}`).trim(),
    password: String(raw.password || "123").trim(),
    pin: String(raw.pin || "1234").trim(),
    preferredMessenger: (raw.preferredMessenger as MessengerChannel) || "eitaa",
    messengerType: (raw.messengerType as MessengerChannel) || "eitaa",
    messengerTarget: String(raw.messengerTarget || raw.phone || ""),
    faceTemplate: raw.faceTemplate as string | undefined,
    biometricKeyId: raw.biometricKeyId as string | undefined,
  };
}
