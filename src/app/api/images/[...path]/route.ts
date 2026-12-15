import { NextRequest, NextResponse } from "next/server";
import { lstat, readFile } from "node:fs/promises";
import { auth } from "@/lib/auth";
import {
  ALLOWED_READ_ROLES,
  LEGACY_ALLOWED_ROLES,
  getContentTypeForExtension,
  getLegacyUploadDir,
  getUploadBaseDir,
  isRoleAllowed,
  isSafeFileName,
  isValidCategory,
  resolveSafeFilePath,
} from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const userRole = (session.user as { role?: string }).role;
  const { path: rawSegments } = await context.params;

  if (!Array.isArray(rawSegments) || rawSegments.length === 0 || rawSegments.length > 2) {
    return NextResponse.json(
      { success: false, error: "Invalid image path" },
      { status: 400 }
    );
  }

  // Decode segments safely
  let segments: string[];
  try {
    segments = rawSegments.map((seg) => decodeURIComponent(seg));
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid image path" },
      { status: 400 }
    );
  }

  let filePath: string | null = null;
  let fileName: string;

  if (segments.length === 2) {
    const [category, requestedFile] = segments;
    if (!isValidCategory(category) || !isSafeFileName(requestedFile)) {
      return NextResponse.json(
        { success: false, error: "Invalid image path" },
        { status: 400 }
      );
    }

    if (!isRoleAllowed(userRole, ALLOWED_READ_ROLES[category])) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 }
      );
    }

    fileName = requestedFile;
    filePath = resolveSafeFilePath(getUploadBaseDir(), [category, requestedFile]);
  } else {
    // Single-segment legacy path support (e.g. /api/images/old-file.jpg)
    const [requestedFile] = segments;
    if (!isSafeFileName(requestedFile)) {
      return NextResponse.json(
        { success: false, error: "Invalid image path" },
        { status: 400 }
      );
    }

    if (!isRoleAllowed(userRole, LEGACY_ALLOWED_ROLES)) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 }
      );
    }

    fileName = requestedFile;
    filePath =
      resolveSafeFilePath(getUploadBaseDir(), [requestedFile]) ??
      null;
  }

  if (!filePath) {
    return NextResponse.json(
      { success: false, error: "Invalid image path" },
      { status: 400 }
    );
  }

  try {
    let targetPath = filePath;
    let fileInfo;
    try {
      fileInfo = await lstat(targetPath);
    } catch (err) {
      // For single-segment legacy files, fall back read-only to public/uploads
      if (
        segments.length === 1 &&
        err &&
        typeof err === "object" &&
        "code" in err &&
        (err as { code?: string }).code === "ENOENT"
      ) {
        const legacyPath = resolveSafeFilePath(getLegacyUploadDir(), [fileName]);
        if (!legacyPath) {
          return NextResponse.json(
            { success: false, error: "Image not found" },
            { status: 404 }
          );
        }
        targetPath = legacyPath;
        fileInfo = await lstat(targetPath);
      } else {
        throw err;
      }
    }

    if (!fileInfo.isFile()) {
      return NextResponse.json(
        { success: false, error: "Image not found" },
        { status: 404 }
      );
    }

    const fileBuffer = await readFile(targetPath);
    const contentType = getContentTypeForExtension(fileName);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(fileBuffer.byteLength),
        "Cache-Control": "private, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "ENOENT"
    ) {
      return NextResponse.json(
        { success: false, error: "Image not found" },
        { status: 404 }
      );
    }

    console.error("Image retrieval error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to retrieve image" },
      { status: 500 }
    );
  }
}
