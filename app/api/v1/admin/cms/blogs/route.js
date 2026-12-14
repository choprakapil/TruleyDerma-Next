import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { readJsonBody } from "@/lib/readJsonBody";
import { CMS_EDITOR_ROLES, handleAdminError, logAdminAudit, revalidateCms } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAuth();
    const blogs = await prisma.blogPost.findMany({ orderBy: { sortOrder: "asc" } });
    return NextResponse.json({ success: true, data: blogs });
  } catch (error) {
    return handleAdminError(error, "CMS Blogs GET");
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
    if (!body.title || !body.slug) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Blog title and slug are required." } },
        { status: 400 }
      );
    }

    const count = await prisma.blogPost.count();
    const created = await prisma.blogPost.create({
      data: {
        slug: body.slug.trim(),
        title: body.title.trim(),
        category: body.category || "Dermatology",
        dateLabel: body.dateLabel || new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
        readTime: body.readTime || "4 min read",
        author: body.author || "Dr. Megha Aggarwal",
        authorTitle: body.authorTitle || "Founder, Truly Derma",
        image: body.image || "/images/treatments/hydra-facial.png",
        excerpt: body.excerpt || "",
        content: Array.isArray(body.content) ? body.content : [],
        metaTitle: body.metaTitle || `${body.title} | Truly Derma`,
        metaDescription: body.metaDescription || body.excerpt || "",
        status: body.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
        sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : count,
      },
    });

    if (created.status === "PUBLISHED") revalidateCms();
    await logAdminAudit(user.id, "CMS_BLOG_CREATE", "BlogPost", created.id, { slug: created.slug }, request);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    return handleAdminError(error, "CMS Blogs POST");
  }
}
