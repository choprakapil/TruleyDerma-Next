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

    const existing = await prisma.blogPost.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Blog post not found." } },
        { status: 404 }
      );
    }

    const body = parsed.data;
    const mode = body.mode || "publish";

    if (mode === "draft") {
      const updated = await prisma.blogPost.update({
        where: { id: params.id },
        data: { draftData: body.payload || body },
      });
      await logAdminAudit(user.id, "CMS_BLOG_DRAFT", "BlogPost", updated.id, { slug: updated.slug }, request);
      return NextResponse.json({ success: true, data: updated });
    }

    if (mode === "discard_draft") {
      const updated = await prisma.blogPost.update({
        where: { id: params.id },
        data: { draftData: null },
      });
      return NextResponse.json({ success: true, data: updated });
    }

    const src = body.payload || (mode === "publish_existing_draft" && existing.draftData ? existing.draftData : body);
    const updated = await prisma.blogPost.update({
      where: { id: params.id },
      data: {
        ...(src.slug !== undefined ? { slug: src.slug } : {}),
        ...(src.title !== undefined ? { title: src.title } : {}),
        ...(src.category !== undefined ? { category: src.category } : {}),
        ...(src.dateLabel !== undefined ? { dateLabel: src.dateLabel } : {}),
        ...(src.readTime !== undefined ? { readTime: src.readTime } : {}),
        ...(src.author !== undefined ? { author: src.author } : {}),
        ...(src.authorTitle !== undefined ? { authorTitle: src.authorTitle } : {}),
        ...(src.image !== undefined ? { image: src.image } : {}),
        ...(src.excerpt !== undefined ? { excerpt: src.excerpt } : {}),
        ...(src.content !== undefined ? { content: src.content } : {}),
        ...(src.metaTitle !== undefined ? { metaTitle: src.metaTitle } : {}),
        ...(src.metaDescription !== undefined ? { metaDescription: src.metaDescription } : {}),
        ...(src.sortOrder !== undefined ? { sortOrder: Number(src.sortOrder) } : {}),
        status: src.status || "PUBLISHED",
        draftData: null,
      },
    });

    revalidateCms();
    await logAdminAudit(user.id, "CMS_BLOG_PUBLISH", "BlogPost", updated.id, { slug: updated.slug }, request);
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return handleAdminError(error, "CMS Blogs PATCH");
  }
}

export async function DELETE(request, { params }) {
  try {
    const user = await requireAuth(CMS_EDITOR_ROLES);
    const deleted = await prisma.blogPost.delete({ where: { id: params.id } });
    revalidateCms();
    await logAdminAudit(user.id, "CMS_BLOG_DELETE", "BlogPost", params.id, { slug: deleted.slug }, request);
    return NextResponse.json({ success: true, data: { deletedId: params.id } });
  } catch (error) {
    return handleAdminError(error, "CMS Blogs DELETE");
  }
}
