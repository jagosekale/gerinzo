import path from "node:path";
import { mkdir, access, constants } from "node:fs/promises";

export const UPLOAD_CATEGORIES = [
  "products",
  "inventory",
  "field-visits",
  "payments",
] as const;

export type UploadCategory = (typeof UPLOAD_CATEGORIES)[number];

export const ALLOWED_INPUT_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export const ALLOWED_SHARP_FORMATS = new Set(["jpeg", "png", "webp"]);

export const ALLOWED_EXTENSIONS = new Set([".webp", ".jpg", ".jpeg", ".png"]);

export const ALLOWED_UPLOAD_ROLES: Record<UploadCategory, readonly string[]> = {
  products: ["OWNER", "ADMIN", "WAREHOUSE"],
  inventory: ["OWNER", "ADMIN", "WAREHOUSE"],
  "field-visits": ["OWNER", "ADMIN", "SALES"],
  payments: ["OWNER", "ADMIN", "KEUANGAN"],
};

export const ALLOWED_READ_ROLES: Record<UploadCategory, readonly string[]> = {
  products: ["OWNER", "ADMIN", "WAREHOUSE", "SALES", "HELPER", "KEUANGAN"],
  inventory: ["OWNER", "ADMIN", "WAREHOUSE"],
  "field-visits": ["OWNER", "ADMIN", "SALES", "KEUANGAN"],
  payments: ["OWNER", "ADMIN", "KEUANGAN"],
};

export const LEGACY_ALLOWED_ROLES = [
  "OWNER",
  "ADMIN",
  "WAREHOUSE",
  "SALES",
  "HELPER",
  "KEUANGAN",
] as const;

export const LEGACY_DELETE_ROLES = [
  "OWNER",
  "ADMIN",
  "SALES",
  "KEUANGAN",
] as const;

export function getUploadBaseDir(): string {
  return path.resolve(
    process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads")
  );
}

export function getLegacyUploadDir(): string {
  return path.resolve(process.cwd(), "public", "uploads");
}

export function getMaxUploadFileSize(): number {
  const parsed = Number(process.env.MAX_UPLOAD_SIZE_BYTES);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return 5 * 1024 * 1024; // 5 MB
}

export function getMaxFilesPerRequest(): number {
  const parsed = Number(process.env.MAX_UPLOAD_FILES);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.min(Math.floor(parsed), 20);
  }
  return 10;
}

export function getMaxInputDimension(): number {
  const parsed = Number(process.env.MAX_IMAGE_INPUT_DIMENSION);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return 8000;
}

export function getMaxInputPixels(): number {
  const parsed = Number(process.env.MAX_IMAGE_PIXELS);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return 40_000_000; // 40 MP
}

export function getOutputMaxDimension(): number {
  return 1200;
}

export function getOutputWebpQuality(): number {
  const parsed = Number(process.env.UPLOAD_WEBP_QUALITY);
  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
    return Math.round(parsed);
  }
  return 80;
}

export function isValidCategory(value: string): value is UploadCategory {
  return (UPLOAD_CATEGORIES as readonly string[]).includes(value);
}

export function isRoleAllowed(
  role: string | undefined,
  allowedRoles: readonly string[]
): boolean {
  if (!role) return false;
  return allowedRoles.includes(role);
}

export function getDefaultCategoryForRole(
  role: string | undefined
): UploadCategory | null {
  if (role === "SALES") return "field-visits";
  if (role === "KEUANGAN") return "payments";
  if (role === "WAREHOUSE") return "inventory";
  if (role === "OWNER" || role === "ADMIN") return "field-visits";
  return null;
}

export function isSafeFileName(fileName: string): boolean {
  if (!fileName || fileName.length > 255) return false;
  if (
    fileName.includes("/") ||
    fileName.includes("\\") ||
    fileName.includes("\0") ||
    fileName.includes("..")
  ) {
    return false;
  }
  if (fileName.startsWith(".")) return false;
  const ext = path.extname(fileName).toLowerCase();
  return ALLOWED_EXTENSIONS.has(ext);
}

export function resolveSafeFilePath(
  baseDir: string,
  segments: string[]
): string | null {
  if (segments.length === 0) return null;
  for (const segment of segments) {
    if (
      !segment ||
      segment.includes("\0") ||
      segment.includes("\\") ||
      segment.includes("/") ||
      segment === "." ||
      segment === ".." ||
      segment.startsWith(".")
    ) {
      return null;
    }
  }

  const fileName = segments[segments.length - 1];
  if (!isSafeFileName(fileName)) return null;

  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, ...segments);

  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }

  return resolvedTarget;
}

export interface ParsedImageTarget {
  isLegacy: boolean;
  category?: UploadCategory;
  filename: string;
}

export function parseImagePathname(
  rawPathname: string
): ParsedImageTarget | null {
  if (!rawPathname || typeof rawPathname !== "string") return null;
  if (rawPathname.includes("\0") || rawPathname.includes("\\")) return null;

  let pathname = rawPathname.trim();
  // Strip query string / hash if present
  pathname = pathname.split("?")[0].split("#")[0];

  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (pathname.includes("..") || pathname.includes("\\") || pathname.includes("\0")) {
    return null;
  }

  const normalized = pathname.replace(/^\/+/, "");
  const parts = normalized.split("/");

  // New format: /api/images/<category>/<filename>
  if (parts.length === 4 && parts[0] === "api" && parts[1] === "images") {
    const [, , category, filename] = parts;
    if (!isValidCategory(category) || !isSafeFileName(filename)) return null;
    return { isLegacy: false, category, filename };
  }

  // Legacy format: /uploads/<filename>
  if (parts.length === 2 && parts[0] === "uploads") {
    const [, filename] = parts;
    if (!isSafeFileName(filename)) return null;
    return { isLegacy: true, filename };
  }

  return null;
}

export function getContentTypeForExtension(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  switch (ext) {
    case ".webp":
      return "image/webp";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    default:
      return "application/octet-stream";
  }
}

export async function ensureWritableCategoryDir(
  category: UploadCategory
): Promise<string> {
  const targetDir = path.join(getUploadBaseDir(), category);
  await mkdir(targetDir, { recursive: true });
  await access(targetDir, constants.W_OK);
  return targetDir;
}

// Simple in-memory per-user rate limiter (suitable for single-instance deployment)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkUploadRateLimit(userId: string): {
  allowed: boolean;
  retryAfterSeconds?: number;
} {
  const now = Date.now();

  // Opportunistic cleanup to keep memory bounded
  if (rateLimitBuckets.size > 500) {
    for (const [key, bucket] of rateLimitBuckets) {
      if (bucket.resetAt <= now) {
        rateLimitBuckets.delete(key);
      }
    }
  }

  const existing = rateLimitBuckets.get(userId);
  if (!existing || existing.resetAt <= now) {
    rateLimitBuckets.set(userId, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return { allowed: true };
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true };
}
