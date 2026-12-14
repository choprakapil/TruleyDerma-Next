import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import prisma from "@/lib/prisma";

export const CMS_CACHE_TAG = "cms-content";
export const CMS_EDITOR_ROLES = ["SUPER_ADMIN", "RECEPTION_STAFF"];

/** Revalidate all cached public CMS content immediately after publish/update. */
export function revalidateCms() {
  try {
    revalidateTag(CMS_CACHE_TAG);
    revalidatePath("/", "layout");
  } catch (err) {
    console.warn("Revalidation skipped:", err?.message);
  }
}

/** Extract client IP safely for AuditLog records. */
export function getClientIp(request) {
  const forwarded = request?.headers?.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request?.headers?.get("x-real-ip") || "unknown";
}

/** Write an admin CMS action to AuditLog without failing the primary request. */
export async function logAdminAudit(userId, action, entityType, entityId, details = null, request = null) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: userId || null,
        action,
        entityType,
        entityId: entityId ? String(entityId) : null,
        details,
        ipAddress: request ? getClientIp(request) : null,
      },
    });
  } catch (err) {
    console.error("Audit log error:", err);
  }
}

/** Standardized JSON error handler for all /api/v1/admin/* routes. */
export function handleAdminError(error, context = "Admin CMS API") {
  if (error?.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Authentication required." } },
      { status: 401 }
    );
  }
  if (error?.message === "FORBIDDEN") {
    return NextResponse.json(
      { success: false, error: { code: "FORBIDDEN", message: "Insufficient permissions." } },
      { status: 403 }
    );
  }
  if (error?.code === "P2002") {
    return NextResponse.json(
      { success: false, error: { code: "CONFLICT", message: "A record with this unique slug or key already exists." } },
      { status: 409 }
    );
  }
  if (error?.code === "P2025") {
    return NextResponse.json(
      { success: false, error: { code: "NOT_FOUND", message: "Requested record was not found." } },
      { status: 404 }
    );
  }
  console.error(`${context} error:`, error);
  return NextResponse.json(
    { success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error." } },
    { status: 500 }
  );
}
