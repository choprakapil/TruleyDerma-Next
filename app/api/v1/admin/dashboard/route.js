import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireAuth();

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      totalBookings,
      todayBookings,
      newBookings,
      confirmedBookings,
      totalContactEnquiries,
      newContactEnquiries,
      recentBookings,
      recentEnquiries,
    ] = await Promise.all([
      prisma.booking.count(),
      prisma.booking.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.booking.count({ where: { status: "NEW" } }),
      prisma.booking.count({ where: { status: "CONFIRMED" } }),
      prisma.contactEnquiry.count(),
      prisma.contactEnquiry.count({ where: { status: "NEW" } }),
      prisma.booking.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { notes: true } },
        },
      }),
      prisma.contactEnquiry.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { notes: true } },
        },
      }),
    ]);

    const stats = {
      totalBookings,
      todayBookings,
      newBookings,
      confirmedBookings,
      totalContactEnquiries,
      newContactEnquiries,
      pendingFollowUps: newBookings + newContactEnquiries,
    };

    return NextResponse.json({
      success: true,
      data: {
        stats,
        recentBookings,
        recentEnquiries,
        userRole: user.role,
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Not authenticated." } },
        { status: 401 }
      );
    }
    console.error("Admin Dashboard API error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error." } },
      { status: 500 }
    );
  }
}
