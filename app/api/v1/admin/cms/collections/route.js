import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { readJsonBody } from "@/lib/readJsonBody";
import { CMS_EDITOR_ROLES, handleAdminError, logAdminAudit, revalidateCms } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

const COLLECTION_CONFIG = {
  doctor: {
    model: () => prisma.doctor,
    orderBy: { sortOrder: "asc" },
    entityName: "Doctor",
  },
  branch: {
    model: () => prisma.branch,
    orderBy: { sortOrder: "asc" },
    entityName: "Branch",
  },
  testimonial: {
    model: () => prisma.testimonial,
    orderBy: { sortOrder: "asc" },
    entityName: "Testimonial",
  },
  beforeAfter: {
    model: () => prisma.beforeAfterCase,
    orderBy: { sortOrder: "asc" },
    entityName: "BeforeAfterCase",
  },
  faq: {
    model: () => prisma.faqItem,
    orderBy: { sortOrder: "asc" },
    entityName: "FaqItem",
  },
  navigation: {
    model: () => prisma.navigationItem,
    orderBy: [{ location: "asc" }, { sortOrder: "asc" }],
    entityName: "NavigationItem",
  },
};

export async function GET(request) {
  try {
    await requireAuth();
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");

    if (type && COLLECTION_CONFIG[type]) {
      const cfg = COLLECTION_CONFIG[type];
      const items = await cfg.model().findMany({ orderBy: cfg.orderBy });
      return NextResponse.json({ success: true, data: items });
    }

    const [doctors, branches, testimonials, beforeAfter, faqs, navigation] = await Promise.all([
      prisma.doctor.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.branch.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.testimonial.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.beforeAfterCase.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.faqItem.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.navigationItem.findMany({ orderBy: [{ location: "asc" }, { sortOrder: "asc" }] }),
    ]);

    return NextResponse.json({
      success: true,
      data: { doctors, branches, testimonials, beforeAfter, faqs, navigation },
    });
  } catch (error) {
    return handleAdminError(error, "CMS Collections GET");
  }
}

export async function POST(request) {
  try {
    const user = await requireAuth(CMS_EDITOR_ROLES);
    const parsed = await readJsonBody(request, 256 * 1024);
    if (!parsed.ok) {
      return NextResponse.json(
        { success: false, error: { code: parsed.code, message: parsed.message } },
        { status: parsed.status }
      );
    }

    const { type, data } = parsed.data;
    const cfg = COLLECTION_CONFIG[type];
    if (!cfg || !data || typeof data !== "object") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Valid collection type and data object are required." } },
        { status: 400 }
      );
    }

    const clean = { ...data };
    delete clean.id;
    delete clean.createdAt;
    delete clean.updatedAt;

    const created = await cfg.model().create({ data: clean });
    revalidateCms();
    await logAdminAudit(user.id, `CMS_${type.toUpperCase()}_CREATE`, cfg.entityName, created.id, null, request);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    return handleAdminError(error, "CMS Collections POST");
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

    const { type, id, data } = parsed.data;
    const cfg = COLLECTION_CONFIG[type];
    if (!cfg || !id || !data || typeof data !== "object") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Valid collection type, id, and data are required." } },
        { status: 400 }
      );
    }

    const clean = { ...data };
    delete clean.id;
    delete clean.createdAt;
    delete clean.updatedAt;

    const updated = await cfg.model().update({ where: { id }, data: clean });
    revalidateCms();
    await logAdminAudit(user.id, `CMS_${type.toUpperCase()}_UPDATE`, cfg.entityName, id, null, request);
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return handleAdminError(error, "CMS Collections PATCH");
  }
}

export async function DELETE(request) {
  try {
    const user = await requireAuth(CMS_EDITOR_ROLES);
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const id = searchParams.get("id");
    const cfg = COLLECTION_CONFIG[type];

    if (!cfg || !id) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Valid type and id query parameters are required." } },
        { status: 400 }
      );
    }

    await cfg.model().delete({ where: { id } });
    revalidateCms();
    await logAdminAudit(user.id, `CMS_${type.toUpperCase()}_DELETE`, cfg.entityName, id, null, request);
    return NextResponse.json({ success: true, data: { deletedId: id } });
  } catch (error) {
    return handleAdminError(error, "CMS Collections DELETE");
  }
}
