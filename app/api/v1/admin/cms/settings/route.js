import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { readJsonBody } from "@/lib/readJsonBody";
import { CMS_EDITOR_ROLES, handleAdminError, logAdminAudit, revalidateCms } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAuth();
    const [settings, navigation, branches] = await Promise.all([
      prisma.websiteSetting.findMany({ orderBy: { key: "asc" } }),
      prisma.navigationItem.findMany({ orderBy: [{ location: "asc" }, { sortOrder: "asc" }] }),
      prisma.branch.findMany({ orderBy: { sortOrder: "asc" } }),
    ]);

    return NextResponse.json({
      success: true,
      data: { settings, navigation, branches },
    });
  } catch (error) {
    return handleAdminError(error, "CMS Settings GET");
  }
}

export async function PATCH(request) {
  try {
    const user = await requireAuth(CMS_EDITOR_ROLES);
    const parsed = await readJsonBody(request, 256 * 1024);
    if (!parsed.ok) {
      return NextResponse.json(
        { success: false, error: { code: parsed.code, message: parsed.message } },
        { status: parsed.status }
      );
    }

    const { key, label, data, mode = "publish" } = parsed.data;
    if (!key || typeof key !== "string") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Setting key is required." } },
        { status: 400 }
      );
    }

    const existing = await prisma.websiteSetting.findUnique({ where: { key } });

    let updated;
    if (mode === "draft") {
      updated = await prisma.websiteSetting.upsert({
        where: { key },
        update: {
          ...(label ? { label } : {}),
          draftData: data,
          updatedBy: user.email,
        },
        create: {
          key,
          label: label || key,
          data: data || {},
          draftData: data,
          updatedBy: user.email,
        },
      });
    } else if (mode === "discard_draft") {
      if (!existing) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Setting not found." } },
          { status: 404 }
        );
      }
      updated = await prisma.websiteSetting.update({
        where: { key },
        data: { draftData: null, updatedBy: user.email },
      });
    } else {
      const nextData = data !== undefined ? data : existing?.draftData || existing?.data || {};
      updated = await prisma.websiteSetting.upsert({
        where: { key },
        update: {
          ...(label ? { label } : {}),
          data: nextData,
          draftData: null,
          updatedBy: user.email,
        },
        create: {
          key,
          label: label || key,
          data: nextData,
          draftData: null,
          updatedBy: user.email,
        },
      });
      revalidateCms();
    }

    await logAdminAudit(
      user.id,
      `CMS_SETTING_${mode.toUpperCase()}`,
      "WebsiteSetting",
      updated.id,
      { key },
      request
    );

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return handleAdminError(error, "CMS Settings PATCH");
  }
}
