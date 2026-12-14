import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { readJsonBody } from "@/lib/readJsonBody";
import { CMS_EDITOR_ROLES, handleAdminError, logAdminAudit } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

const UPLOAD_ROOT = process.env.UPLOAD_DIR || path.join(process.cwd(), "public", "uploads");
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

export async function GET(request) {
  try {
    await requireAuth();
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const q = searchParams.get("q")?.trim();

    const where = {};
    if (category && category !== "ALL") where.category = category;
    if (q) {
      where.OR = [
        { filename: { contains: q } },
        { altText: { contains: q } },
        { url: { contains: q } },
      ];
    }

    const assets = await prisma.mediaAsset.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: assets });
  } catch (error) {
    return handleAdminError(error, "CMS Media GET");
  }
}

export async function POST(request) {
  try {
    const user = await requireAuth(CMS_EDITOR_ROLES);
    const formData = await request.formData();
    const file = formData.get("file");
    const category = String(formData.get("category") || "GENERAL").toUpperCase();
    const altText = String(formData.get("altText") || "").trim();

    if (!file || typeof file === "string") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Image file is required." } },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_FILE_TYPE", message: "Only JPEG, PNG, WebP, GIF, and SVG images are allowed." } },
        { status: 400 }
      );
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    if (inputBuffer.length > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, error: { code: "PAYLOAD_TOO_LARGE", message: "Maximum upload size is 10MB." } },
        { status: 413 }
      );
    }

    await fs.mkdir(UPLOAD_ROOT, { recursive: true });

    const baseName = path
      .basename(file.name || "image", path.extname(file.name || ""))
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "upload";
    const uniqueSuffix = crypto.randomBytes(4).toString("hex");

    let outputBuffer = inputBuffer;
    let ext = path.extname(file.name || "").toLowerCase() || ".webp";
    let mimeType = file.type;
    let width = null;
    let height = null;

    if (file.type !== "image/svg+xml" && file.type !== "image/gif") {
      const img = sharp(inputBuffer).rotate();
      const meta = await img.metadata();
      width = meta.width || null;
      height = meta.height || null;
      outputBuffer = await img
        .resize({ width: 1920, withoutEnlargement: true })
        .webp({ quality: 86 })
        .toBuffer();
      ext = ".webp";
      mimeType = "image/webp";
    }

    const filename = `${baseName}-${uniqueSuffix}${ext}`;
    const destPath = path.join(UPLOAD_ROOT, filename);
    await fs.writeFile(destPath, outputBuffer);

    const url = `/api/uploads/${filename}`;
    const created = await prisma.mediaAsset.create({
      data: {
        filename,
        originalName: file.name || filename,
        url,
        mimeType,
        sizeBytes: outputBuffer.length,
        width,
        height,
        altText: altText || baseName.replace(/-/g, " "),
        category,
        uploadedBy: user.email,
      },
    });

    await logAdminAudit(user.id, "CMS_MEDIA_UPLOAD", "MediaAsset", created.id, { url }, request);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    return handleAdminError(error, "CMS Media POST");
  }
}

export async function PATCH(request) {
  try {
    const user = await requireAuth(CMS_EDITOR_ROLES);
    const parsed = await readJsonBody(request, 32 * 1024);
    if (!parsed.ok) {
      return NextResponse.json(
        { success: false, error: { code: parsed.code, message: parsed.message } },
        { status: parsed.status }
      );
    }

    const { id, altText, category } = parsed.data;
    if (!id) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Media asset id is required." } },
        { status: 400 }
      );
    }

    const updated = await prisma.mediaAsset.update({
      where: { id },
      data: {
        ...(altText !== undefined ? { altText } : {}),
        ...(category !== undefined ? { category: String(category).toUpperCase() } : {}),
      },
    });

    await logAdminAudit(user.id, "CMS_MEDIA_UPDATE", "MediaAsset", id, { altText }, request);
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return handleAdminError(error, "CMS Media PATCH");
  }
}

export async function DELETE(request) {
  try {
    const user = await requireAuth(CMS_EDITOR_ROLES);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Asset id is required." } },
        { status: 400 }
      );
    }

    const asset = await prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Asset not found." } },
        { status: 404 }
      );
    }

    if (asset.url.startsWith("/api/uploads/")) {
      const filePath = path.join(UPLOAD_ROOT, path.basename(asset.url));
      await fs.unlink(filePath).catch(() => {});
    }

    await prisma.mediaAsset.delete({ where: { id } });
    await logAdminAudit(user.id, "CMS_MEDIA_DELETE", "MediaAsset", id, { url: asset.url }, request);
    return NextResponse.json({ success: true, data: { deletedId: id } });
  } catch (error) {
    return handleAdminError(error, "CMS Media DELETE");
  }
}
