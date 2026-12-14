import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { handleAdminError } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAuth();

    const [
      pagesCount,
      sectionsCount,
      draftSectionsCount,
      treatmentsCount,
      categoriesCount,
      blogsCount,
      testimonialsCount,
      casesCount,
      branchesCount,
      faqsCount,
      mediaCount,
      settingsCount,
      draftTreatmentsCount,
      draftBlogsCount,
      draftSettingsCount,
    ] = await Promise.all([
      prisma.page.count(),
      prisma.pageSection.count(),
      prisma.pageSection.count({ where: { NOT: { draftContent: { equals: null } } } }),
      prisma.treatment.count(),
      prisma.treatmentCategory.count(),
      prisma.blogPost.count(),
      prisma.testimonial.count(),
      prisma.beforeAfterCase.count(),
      prisma.branch.count(),
      prisma.faqItem.count(),
      prisma.mediaAsset.count(),
      prisma.websiteSetting.count(),
      prisma.treatment.count({ where: { NOT: { draftData: { equals: null } } } }),
      prisma.blogPost.count({ where: { NOT: { draftData: { equals: null } } } }),
      prisma.websiteSetting.count({ where: { NOT: { draftData: { equals: null } } } }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        pagesCount,
        sectionsCount,
        treatmentsCount,
        categoriesCount,
        blogsCount,
        testimonialsCount,
        casesCount,
        branchesCount,
        faqsCount,
        mediaCount,
        settingsCount,
        pendingDrafts:
          draftSectionsCount + draftTreatmentsCount + draftBlogsCount + draftSettingsCount,
      },
    });
  } catch (error) {
    return handleAdminError(error, "CMS Overview");
  }
}
