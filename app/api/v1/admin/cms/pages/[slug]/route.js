import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { readJsonBody } from "@/lib/readJsonBody";
import { CMS_EDITOR_ROLES, handleAdminError, logAdminAudit, revalidateCms } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

export async function GET(_request, { params }) {
  try {
    await requireAuth();
    const page = await prisma.page.findUnique({
      where: { slug: params.slug },
      include: { sections: { orderBy: { sortOrder: "asc" } } },
    });
    if (!page) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Page not found." } },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: page });
  } catch (error) {
    return handleAdminError(error, "CMS Page GET");
  }
}

export async function PATCH(request, { params }) {
  try {
    const user = await requireAuth(CMS_EDITOR_ROLES);
    const parsed = await readJsonBody(request, 512 * 1024);
    if (!parsed.ok) {
      return NextResponse.json(
        { success: false, error: { code: parsed.code, message: parsed.message } },
        { status: parsed.status }
      );
    }

    const page = await prisma.page.findUnique({ where: { slug: params.slug } });
    if (!page) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Page not found." } },
        { status: 404 }
      );
    }

    const { action, metaTitle, metaDescription, title, sectionId, sectionKey, content, isVisible, sortOrder, orderedIds } = parsed.data;

    // 1. Update page metadata
    if (action === "update_page_meta") {
      const updated = await prisma.page.update({
        where: { id: page.id },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(metaTitle !== undefined ? { metaTitle } : {}),
          ...(metaDescription !== undefined ? { metaDescription } : {}),
        },
        include: { sections: { orderBy: { sortOrder: "asc" } } },
      });
      revalidateCms();
      await logAdminAudit(user.id, "CMS_PAGE_META_UPDATE", "Page", page.id, { slug: page.slug }, request);
      return NextResponse.json({ success: true, data: updated });
    }

    // 2. Reorder sections
    if (action === "reorder_sections" && Array.isArray(orderedIds)) {
      await prisma.$transaction(
        orderedIds.map((id, idx) =>
          prisma.pageSection.update({
            where: { id },
            data: { sortOrder: idx },
          })
        )
      );
      revalidateCms();
      const updated = await prisma.page.findUnique({
        where: { id: page.id },
        include: { sections: { orderBy: { sortOrder: "asc" } } },
      });
      await logAdminAudit(user.id, "CMS_SECTIONS_REORDER", "Page", page.id, { slug: page.slug }, request);
      return NextResponse.json({ success: true, data: updated });
    }

    // 3. Section-level draft / publish / toggle visibility
    const targetSection = sectionId
      ? await prisma.pageSection.findUnique({ where: { id: sectionId } })
      : sectionKey
      ? await prisma.pageSection.findUnique({ where: { pageId_sectionKey: { pageId: page.id, sectionKey } } })
      : null;

    if (!targetSection || targetSection.pageId !== page.id) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Page section not found." } },
        { status: 404 }
      );
    }

    let updatedSection;
    if (action === "save_draft") {
      updatedSection = await prisma.pageSection.update({
        where: { id: targetSection.id },
        data: {
          draftContent: content !== undefined ? content : targetSection.draftContent,
          ...(isVisible !== undefined ? { isVisible: Boolean(isVisible) } : {}),
        },
      });
    } else if (action === "discard_draft") {
      updatedSection = await prisma.pageSection.update({
        where: { id: targetSection.id },
        data: { draftContent: null },
      });
    } else if (action === "toggle_visibility") {
      updatedSection = await prisma.pageSection.update({
        where: { id: targetSection.id },
        data: { isVisible: Boolean(isVisible) },
      });
      revalidateCms();
    } else {
      // Default: publish immediately
      const nextContent = content !== undefined ? content : targetSection.draftContent || targetSection.content;
      updatedSection = await prisma.pageSection.update({
        where: { id: targetSection.id },
        data: {
          content: nextContent,
          draftContent: null,
          status: "PUBLISHED",
          ...(isVisible !== undefined ? { isVisible: Boolean(isVisible) } : {}),
          ...(sortOrder !== undefined ? { sortOrder: Number(sortOrder) } : {}),
        },
      });
      revalidateCms();
    }

    await logAdminAudit(
      user.id,
      `CMS_SECTION_${String(action || "publish").toUpperCase()}`,
      "PageSection",
      targetSection.id,
      { pageSlug: page.slug, sectionKey: targetSection.sectionKey },
      request
    );

    return NextResponse.json({ success: true, data: updatedSection });
  } catch (error) {
    return handleAdminError(error, "CMS Page PATCH");
  }
}
