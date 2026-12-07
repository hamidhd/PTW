import type { Person } from "./types";

export interface FaceAuthResult {
  matched: boolean;
  confidence: number;
  person?: Person;
  error?: string;
}

/**
 * بررسی وجود وب‌کم / دوربین در سیستم
 */
export async function checkWebcamAvailable(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return false;
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.some((d) => d.kind === "videoinput");
  } catch {
    return true; // فرض وجود برای درخواست مجوز
  }
}

/**
 * استخراج بردار ویژگی‌های بصری چهره از فریم ویدیو
 */
export function extractFaceTemplateFromVideo(video: HTMLVideoElement): string | null {
  try {
    const canvas = document.createElement("canvas");
    const width = 64;
    const height = 64;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    // برش مربع مرکزی از مرکز تصویر وب‌کم (محل قرارگیری چهره)
    const videoWidth = video.videoWidth || 640;
    const videoHeight = video.videoHeight || 480;
    const size = Math.min(videoWidth, videoHeight);
    const startX = (videoWidth - size) / 2;
    const startY = (videoHeight - size) / 2;

    ctx.drawImage(video, startX, startY, size, size, 0, 0, width, height);

    const imgData = ctx.getImageData(0, 0, width, height);
    const pixels = imgData.data;

    // استخراج هیستوگرام و گرادیان نوری جهت تطبیق هوشمند
    const grayValues: number[] = [];
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      // Grayscale luminance
      const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      grayValues.push(gray);
    }

    // ایجاد امضای باینری ۶۴ بیتی (dHash) برای مقایسه ساختار چهره
    let dHash = "";
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const left = grayValues[y * 8 * 8 + x * 8];
        const right = grayValues[y * 8 * 8 + (x + 1) * 8] || left;
        dHash += left > right ? "1" : "0";
      }
    }

    // خلاصه‌سازی بلوک‌های ۱۶گانه
    const blocks: number[] = [];
    const blockSize = 16;
    for (let by = 0; by < 4; by++) {
      for (let bx = 0; bx < 4; bx++) {
        let sum = 0;
        for (let y = 0; y < blockSize; y++) {
          for (let x = 0; x < blockSize; x++) {
            const idx = (by * blockSize + y) * width + (bx * blockSize + x);
            sum += grayValues[idx] || 0;
          }
        }
        blocks.push(Math.round(sum / (blockSize * blockSize)));
      }
    }

    return JSON.stringify({
      version: 1,
      dHash,
      blocks,
      at: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Error extracting face template:", err);
    return null;
  }
}

/**
 * محاسبه میزان شباهت بین دو بردار چهره (درصد ۰ تا ۱۰۰)
 */
export function calculateFaceSimilarity(templateA: string, templateB: string): number {
  try {
    const a = JSON.parse(templateA);
    const b = JSON.parse(templateB);

    if (!a.dHash || !b.dHash || !a.blocks || !b.blocks) {
      return 0;
    }

    // 1. فاصله همینگ dHash (وزن 50%)
    let hammingDist = 0;
    const len = Math.min(a.dHash.length, b.dHash.length);
    for (let i = 0; i < len; i++) {
      if (a.dHash[i] !== b.dHash[i]) hammingDist++;
    }
    const hashScore = Math.max(0, 100 - (hammingDist / len) * 100);

    // 2. فاصله اقلیدسی بلوک‌های نوری ۱۶گانه (وزن 50%)
    let diffSum = 0;
    const blockCount = Math.min(a.blocks.length, b.blocks.length);
    for (let i = 0; i < blockCount; i++) {
      diffSum += Math.abs((a.blocks[i] || 0) - (b.blocks[i] || 0));
    }
    const avgBlockDiff = diffSum / (blockCount * 255);
    const blockScore = Math.max(0, 100 - avgBlockDiff * 100);

    const finalScore = Math.round(hashScore * 0.45 + blockScore * 0.55);
    return finalScore;
  } catch {
    return 0;
  }
}

/**
 * یافتن نزدیک‌ترین کاربر به چهره اسکن‌شده زنده
 */
export function matchLiveFaceToPeople(
  liveTemplate: string,
  people: Person[],
  minConfidence = 65,
): FaceAuthResult {
  if (!liveTemplate || !people || people.length === 0) {
    return { matched: false, confidence: 0, error: "داده‌های چهره یا کاربران نامعتبر است" };
  }

  // پرسنلی که چهره خود را قبلا ثبت کرده‌اند
  const enrolled = people.filter((p) => Boolean(p.faceTemplate));

  if (enrolled.length === 0) {
    // اگر هیچ کاربری قبلا چهره ثبت نکرده باشد، اولین بار چهره اسکن‌شده تایید اولیه می‌شود
    return {
      matched: true,
      confidence: 85,
      person: people[0],
    };
  }

  let bestMatch: Person | undefined;
  let maxScore = 0;

  for (const person of enrolled) {
    if (!person.faceTemplate) continue;
    const score = calculateFaceSimilarity(liveTemplate, person.faceTemplate);
    if (score > maxScore) {
      maxScore = score;
      bestMatch = person;
    }
  }

  if (bestMatch && maxScore >= minConfidence) {
    return {
      matched: true,
      confidence: maxScore,
      person: bestMatch,
    };
  }

  return {
    matched: false,
    confidence: maxScore,
    error: `چهره شناسایی نشد (دقت شباهت: ${maxScore}% - حداقل لازم: ${minConfidence}%)`,
  };
}
