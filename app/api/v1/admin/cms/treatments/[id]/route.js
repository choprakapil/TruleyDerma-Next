import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { readJsonBody } from "@/lib/readJsonBody";
import { CMS_EDITOR_ROLES, handleAdminError, logAdminAudit, revalidateCms } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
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
      const updated = await prisma.treatmentCategory.update({
        where: { id: params.id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.tagline !== undefined ? { tagline: body.tagline } : {}),
          ...(body.description !== undefined ? { description: body.description } : {}),
          ...(body.image !== undefined ? { image: body.image } : {}),
          ...(body.bgBanner !== undefined ? { bgBanner: body.bgBanner } : {}),
          ...(body.badge !== undefined ? { badge: body.badge } : {}),
          ...(body.sortOrder !== undefined ? { sortOrder: Number(body.sortOrder) } : {}),
          ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        },
      });
      revalidateCms();
      await logAdminAudit(user.id, "CMS_CATEGORY_UPDATE", "TreatmentCategory", updated.id, { slug: updated.slug }, request);
      return NextResponse.json({ success: true, data: updated });
    }

    const existing = await prisma.treatment.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Treatment not found." } },
        { status: 404 }
      );
    }

    const mode = body.mode || "publish";
    if (mode === "draft") {
      const updated = await prisma.treatment.update({
        where: { id: params.id },
        data: { draftData: body.payload || body },
      });
      await logAdminAudit(user.id, "CMS_TREATMENT_DRAFT", "Treatment", updated.id, { slug: updated.slug }, request);
      return NextResponse.json({ success: true, data: updated });
    }

    if (mode === "discard_draft") {
      const updated = await prisma.treatment.update({
        where: { id: params.id },
        data: { draftData: null },
      });
      return NextResponse.json({ success: true, data: updated });
    }

    const src = body.payload || (mode === "publish_existing_draft" && existing.draftData ? existing.draftData : body);
    const categoryKey = src.categoryKey ?? existing.categoryKey;
    const category = categoryKey
      ? await prisma.treatmentCategory.findUnique({ where: { slug: categoryKey } })
      : null;

    const updated = await prisma.treatment.update({
      where: { id: params.id },
      data: {
        ...(src.slug !== undefined ? { slug: src.slug } : {}),
        ...(src.name !== undefined ? { name: src.name } : {}),
        ...(category ? { categoryId: category.id, categoryName: src.categoryName || category.title } : {}),
        ...(src.categoryKey !== undefined ? { categoryKey: src.categoryKey } : {}),
        ...(src.categoryName !== undefined ? { categoryName: src.categoryName } : {}),
        ...(src.plainHeadline !== undefined ? { plainHeadline: src.plainHeadline } : {}),
        ...(src.tagline !== undefined ? { tagline: src.tagline } : {}),
        ...(src.badge !== undefined ? { badge: src.badge } : {}),
        ...(src.description !== undefined ? { description: src.description } : {}),
        ...(src.heroImage !== undefined ? { heroImage: src.heroImage } : {}),
        ...(src.sessionDuration !== undefined ? { sessionDuration: src.sessionDuration } : {}),
        ...(src.downtime !== undefined ? { downtime: src.downtime } : {}),
        ...(src.suitableFor !== undefined ? { suitableFor: src.suitableFor } : {}),
        ...(src.highlights !== undefined ? { highlights: src.highlights } : {}),
        ...(src.procedureSteps !== undefined ? { procedureSteps: src.procedureSteps } : {}),
        ...(src.preCareTips !== undefined ? { preCareTips: src.preCareTips } : {}),
        ...(src.postCareTips !== undefined ? { postCareTips: src.postCareTips } : {}),
        ...(src.metaTitle !== undefined ? { metaTitle: src.metaTitle } : {}),
        ...(src.metaDescription !== undefined ? { metaDescription: src.metaDescription } : {}),
        ...(src.sortOrder !== undefined ? { sortOrder: Number(src.sortOrder) } : {}),
        ...(src.isFeatured !== undefined ? { isFeatured: Boolean(src.isFeatured) } : {}),
        status: src.status || "PUBLISHED",
        draftData: null,
      },
    });

    revalidateCms();
    await logAdminAudit(user.id, "CMS_TREATMENT_PUBLISH", "Treatment", updated.id, { slug: updated.slug }, request);
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return handleAdminError(error, "CMS Treatments PATCH");
  }
}

export async function DELETE(request, { params }) {
  try {
    const user = await requireAuth(CMS_EDITOR_ROLES);
    const deleted = await prisma.treatment.delete({ where: { id: params.id } });
    revalidateCms();
    await logAdminAudit(user.id, "CMS_TREATMENT_DELETE", "Treatment", params.id, { slug: deleted.slug }, request);
    return NextResponse.json({ success: true, data: { deletedId: params.id } });
  } catch (error) {
    return handleAdminError(error, "CMS Treatments DELETE");
  }
}
