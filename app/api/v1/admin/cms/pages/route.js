import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { handleAdminError } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAuth();
    const pages = await prisma.page.findMany({
      orderBy: { slug: "asc" },
      include: {
        sections: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });
    return NextResponse.json({ success: true, data: pages });
  } catch (error) {
    return handleAdminError(error, "CMS Pages GET");
  }
}
