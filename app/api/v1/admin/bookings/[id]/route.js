import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { statusUpdateSchema } from "@/lib/validations";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  try {
    await requireAuth();
    const { id } = params;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        notes: {
          orderBy: { createdAt: "desc" },
          include: {
            adminUser: { select: { id: true, name: true, email: true, role: true } },
          },
        },
      },
    });

    if (!booking) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Booking not found." } },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: { booking } });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED" } }, { status: 401 });
    }
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR" } }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "RECEPTION_STAFF"]);
    const { id } = params;

    const body = await request.json();
    const validation = statusUpdateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            details: validation.error.errors,
          },
        },
        { status: 400 }
      );
    }

    const { status, assignedTo } = validation.data;

    const existing = await prisma.booking.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Booking not found." } },
        { status: 404 }
      );
    }

    // Atomic Transaction: Update Booking Status + Mandatory Audit Record
    const updated = await prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id },
        data: {
          status,
          ...(assignedTo !== undefined ? { assignedTo } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "BOOKING_STATUS_UPDATED",
          entityType: "Booking",
          entityId: id,
          details: {
            previousStatus: existing.status,
            newStatus: status,
            assignedTo,
          },
        },
      });

      return b;
    });

    return NextResponse.json({ success: true, data: { booking: updated } });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED" } }, { status: 401 });
    }
    if (error.message === "FORBIDDEN") {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN" } }, { status: 403 });
    }
    console.error("Booking PATCH error:", error);
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR" } }, { status: 500 });
  }
}
