import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    await requireAuth();

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "15", 10)));
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";
    const branch = searchParams.get("branch")?.trim() || "";

    const where = {};

    if (status && status !== "ALL") {
      where.status = status;
    }

    if (branch && branch !== "ALL") {
      where.branchName = { contains: branch };
    }

    if (search) {
      where.OR = [
        { patientName: { contains: search } },
        { phone: { contains: search } },
        { email: { contains: search } },
        { referenceCode: { contains: search } },
        { treatmentName: { contains: search } },
      ];
    }

    const [total, bookings] = await Promise.all([
      prisma.booking.count({ where }),
      prisma.booking.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          notes: {
            orderBy: { createdAt: "desc" },
            include: {
              adminUser: {
                select: { name: true, email: true },
              },
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        bookings,
        pagination: {
          page,
          limit,
          totalRecords: total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Not authenticated." } },
        { status: 401 }
      );
    }
    console.error("Admin Bookings API error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error." } },
      { status: 500 }
    );
  }
}
