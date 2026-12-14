import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { readJsonBody } from "@/lib/readJsonBody";
import { CMS_EDITOR_ROLES, handleAdminError, logAdminAudit, revalidateCms } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAuth();
    const [categories, treatments] = await Promise.all([
      prisma.treatmentCategory.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.treatment.findMany({ orderBy: { sortOrder: "asc" }, include: { category: true } }),
    ]);
    return NextResponse.json({ success: true, data: { categories, treatments } });
  } catch (error) {
    return handleAdminError(error, "CMS Treatments GET");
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

    const body = parsed.data;
    if (body.entity === "category") {
      if (!body.name || !body.slug) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "Category name and slug are required." } },
          { status: 400 }
        );
      }
      const created = await prisma.treatmentCategory.create({
        data: {
          slug: body.slug.trim(),
          name: body.name.trim(),
          title: (body.title || body.name).trim(),
          tagline: body.tagline || null,
          description: body.description || null,
          image: body.image || null,
          bgBanner: body.bgBanner || null,
          badge: body.badge || null,
          sortOrder: Number(body.sortOrder || 0),
          isActive: body.isActive !== false,
        },
      });
      revalidateCms();
      await logAdminAudit(user.id, "CMS_CATEGORY_CREATE", "TreatmentCategory", created.id, { slug: created.slug }, request);
      return NextResponse.json({ success: true, data: created }, { status: 201 });
    }

    if (!body.name || !body.slug || !body.categoryKey) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Treatment name, slug, and categoryKey are required." } },
        { status: 400 }
      );
    }

    const category = await prisma.treatmentCategory.findUnique({ where: { slug: body.categoryKey } });
    const count = await prisma.treatment.count();

    const created = await prisma.treatment.create({
      data: {
        slug: body.slug.trim(),
        name: body.name.trim(),
        categoryId: category?.id || null,
        categoryKey: body.categoryKey.trim(),
        categoryName: body.categoryName || category?.title || body.categoryKey,
        plainHeadline: body.plainHeadline || null,
        tagline: body.tagline || null,
        badge: body.badge || null,
        description: body.description || "",
        heroImage: body.heroImage || null,
        sessionDuration: body.sessionDuration || null,
        downtime: body.downtime || null,
        suitableFor: Array.isArray(body.suitableFor) ? body.suitableFor : [],
        highlights: Array.isArray(body.highlights) ? body.highlights : [],
        procedureSteps: Array.isArray(body.procedureSteps) ? body.procedureSteps : [],
        preCareTips: Array.isArray(body.preCareTips) ? body.preCareTips : [],
        postCareTips: Array.isArray(body.postCareTips) ? body.postCareTips : [],
        metaTitle: body.metaTitle || `${body.name} | Truly Derma Clinic`,
        metaDescription: body.metaDescription || body.tagline || "",
        status: body.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
        sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : count,
        isFeatured: Boolean(body.isFeatured),
      },
    });

    if (created.status === "PUBLISHED") revalidateCms();
    await logAdminAudit(user.id, "CMS_TREATMENT_CREATE", "Treatment", created.id, { slug: created.slug }, request);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    return handleAdminError(error, "CMS Treatments POST");
  }
}
