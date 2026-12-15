import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import crypto from "node:crypto";
import { lstat, rename, unlink, stat } from "node:fs/promises";
import sharp from "sharp";
import { auth } from "@/lib/auth";
import {
  ALLOWED_INPUT_MIME_TYPES,
  ALLOWED_SHARP_FORMATS,
  ALLOWED_UPLOAD_ROLES,
  LEGACY_DELETE_ROLES,
  UploadCategory,
  checkUploadRateLimit,
  ensureWritableCategoryDir,
  getDefaultCategoryForRole,
  getLegacyUploadDir,
  getMaxFilesPerRequest,
  getMaxInputDimension,
  getMaxInputPixels,
  getMaxUploadFileSize,
  getOutputMaxDimension,
  getOutputWebpQuality,
  getUploadBaseDir,
  isRoleAllowed,
  isValidCategory,
  parseImagePathname,
  resolveSafeFilePath,
} from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface UploadedItem {
  url: string;
  filename: string;
  category: UploadCategory;
  mimeType: "image/webp";
  size: number;
  width: number;
  height: number;
}

class UploadValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function cleanupFiles(filePaths: string[]): Promise<void> {
  await Promise.all(
    filePaths.map(async (fp) => {
      try {
        await unlink(fp);
      } catch {
        // Ignore missing/already-removed files during cleanup
      }
    })
  );
}

// Handle file upload (POST)
export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const userRole = (session.user as { role?: string }).role;
  const rateLimit = checkUploadRateLimit(session.user.id);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many upload requests. Please try again shortly." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds ?? 60),
        },
      }
    );
  }

  const createdFiles: string[] = [];

  try {
    const formData = await req.formData();

    // Validate upload category against fixed allowlist
    const rawCategory = formData.get("category");
    let category: UploadCategory | null = null;

    if (typeof rawCategory === "string" && rawCategory.trim() !== "") {
      const trimmed = rawCategory.trim();
      if (!isValidCategory(trimmed)) {
        return NextResponse.json(
          { success: false, error: "Invalid upload category" },
          { status: 400 }
        );
      }
      category = trimmed;
    } else {
      // Backward-compatible default when older clients omit category
      category = getDefaultCategoryForRole(userRole);
    }

    if (!category || !isRoleAllowed(userRole, ALLOWED_UPLOAD_ROLES[category])) {
      return NextResponse.json(
        { success: false, error: "Forbidden: insufficient permissions to upload to this category" },
        { status: 403 }
      );
    }

    const rawEntries = formData.getAll("files");
    const files = rawEntries.filter(
      (entry): entry is File => entry instanceof File && entry.size > 0
    );

    if (files.length === 0) {
      return NextResponse.json(
        { success: false, error: "No valid files provided" },
        { status: 400 }
      );
    }

    const maxFiles = getMaxFilesPerRequest();
    if (files.length > maxFiles) {
      return NextResponse.json(
        { success: false, error: `Maximum ${maxFiles} files allowed per request` },
        { status: 400 }
      );
    }

    let categoryDir: string;
    try {
      categoryDir = await ensureWritableCategoryDir(category);
    } catch (error) {
      console.error("Upload directory not writable:", error);
      return NextResponse.json(
        { success: false, error: "Upload storage is currently unavailable" },
        { status: 500 }
      );
    }

    const maxFileSize = getMaxUploadFileSize();
    const maxInputDimension = getMaxInputDimension();
    const maxInputPixels = getMaxInputPixels();
    const maxOutputDimension = getOutputMaxDimension();
    const webpQuality = getOutputWebpQuality();

    const uploadedUrls: string[] = [];
    const uploadedItems: UploadedItem[] = [];

    // Process sequentially to minimize peak memory on 1 vCPU / 4 GB RAM VPS
    for (const file of files) {
      if (file.size > maxFileSize) {
        const maxMb = (maxFileSize / (1024 * 1024)).toFixed(0);
        throw new UploadValidationError(
          `File exceeds maximum allowed size of ${maxMb} MB`,
          413
        );
      }

      // Preliminary MIME check (actual content is verified below with sharp)
      if (file.type && !ALLOWED_INPUT_MIME_TYPES.has(file.type.toLowerCase())) {
        throw new UploadValidationError(
          "Only JPEG, PNG, and WebP images are allowed",
          400
        );
      }

      const inputBuffer = Buffer.from(await file.arrayBuffer());

      // Validate actual image content and dimensions via sharp
      let metadata: sharp.Metadata;
      try {
        metadata = await sharp(inputBuffer, {
          limitInputPixels: maxInputPixels,
          failOn: "error",
        }).metadata();
      } catch {
        throw new UploadValidationError(
          "Invalid or corrupted image file",
          400
        );
      }

      if (!metadata.format || !ALLOWED_SHARP_FORMATS.has(metadata.format)) {
        throw new UploadValidationError(
          "Unsupported image format. Only JPEG, PNG, and WebP are allowed",
          400
        );
      }

      if (!metadata.width || !metadata.height) {
        throw new UploadValidationError(
          "Unable to determine image dimensions",
          400
        );
      }

      if (
        metadata.width > maxInputDimension ||
        metadata.height > maxInputDimension
      ) {
        throw new UploadValidationError(
          `Image dimensions exceed maximum allowed (${maxInputDimension}x${maxInputDimension})`,
          400
        );
      }

      const fileName = `${crypto.randomUUID()}.webp`;
      const tempPath = path.join(categoryDir, `.${fileName}.tmp`);
      const finalPath = resolveSafeFilePath(categoryDir, [fileName]);

      if (!finalPath) {
        throw new Error("Failed to resolve target file path");
      }

      createdFiles.push(tempPath);

      const info = await sharp(inputBuffer, {
        limitInputPixels: maxInputPixels,
        failOn: "error",
      })
        .rotate() // Auto-correct orientation based on EXIF
        .resize({
          width: maxOutputDimension,
          height: maxOutputDimension,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: webpQuality })
        .toFile(tempPath);

      await rename(tempPath, finalPath);

      // Replace temp entry with final path so partial-failure cleanup removes the final file
      const tempIndex = createdFiles.indexOf(tempPath);
      if (tempIndex !== -1) {
        createdFiles[tempIndex] = finalPath;
      } else {
        createdFiles.push(finalPath);
      }

      const fileStats = await stat(finalPath);
      const url = `/api/images/${category}/${fileName}`;

      uploadedUrls.push(url);
      uploadedItems.push({
        url,
        filename: fileName,
        category,
        mimeType: "image/webp",
        size: fileStats.size,
        width: info.width,
        height: info.height,
      });
    }

    return NextResponse.json(
      {
        success: true,
        category,
        files: uploadedUrls,
        items: uploadedItems,
      },
      { status: 200 }
    );
  } catch (error) {
    // Clean up any temporary or partially uploaded files from this request
    if (createdFiles.length > 0) {
      await cleanupFiles(createdFiles);
    }

    if (error instanceof UploadValidationError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status }
      );
    }

    console.error("Upload error:", error);
    return NextResponse.json(
      { success: false, error: "Upload failed due to an internal error" },
      { status: 500 }
    );
  }
}

// Handle file deletion (DELETE)
export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const userRole = (session.user as { role?: string }).role;
  const rateLimit = checkUploadRateLimit(session.user.id);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please try again shortly." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds ?? 60),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  const pathname =
    typeof body === "object" && body !== null && "pathname" in body
      ? (body as { pathname?: unknown }).pathname
      : undefined;

  if (typeof pathname !== "string" || !pathname.trim()) {
    return NextResponse.json(
      { success: false, error: "No file path provided" },
      { status: 400 }
    );
  }

  const parsed = parseImagePathname(pathname);
  if (!parsed) {
    return NextResponse.json(
      { success: false, error: "Invalid or unsafe file path" },
      { status: 400 }
    );
  }

  if (parsed.isLegacy) {
    if (!isRoleAllowed(userRole, LEGACY_DELETE_ROLES)) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 }
      );
    }
  } else if (
    !parsed.category ||
    !isRoleAllowed(userRole, ALLOWED_UPLOAD_ROLES[parsed.category])
  ) {
    return NextResponse.json(
      { success: false, error: "Forbidden" },
      { status: 403 }
    );
  }

  const filePath = parsed.isLegacy
    ? resolveSafeFilePath(getLegacyUploadDir(), [parsed.filename])
    : resolveSafeFilePath(getUploadBaseDir(), [
        parsed.category!,
        parsed.filename,
      ]);

  if (!filePath) {
    return NextResponse.json(
      { success: false, error: "Invalid file path" },
      { status: 400 }
    );
  }

  try {
    const fileInfo = await lstat(filePath);
    if (!fileInfo.isFile()) {
      return NextResponse.json(
        { success: false, error: "File not found" },
        { status: 404 }
      );
    }

    await unlink(filePath);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "ENOENT"
    ) {
      return NextResponse.json(
        { success: false, error: "File not found" },
        { status: 404 }
      );
    }

    console.error("Delete error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete file" },
      { status: 500 }
    );
  }
}
