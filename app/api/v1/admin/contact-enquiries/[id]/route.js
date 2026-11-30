import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { statusUpdateSchema } from "@/lib/validations";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  try {
    await requireAuth();
    const { id } = params;

    const enquiry = await prisma.contactEnquiry.findUnique({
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

    if (!enquiry) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Enquiry not found." } },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: { enquiry } });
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

    const existing = await prisma.contactEnquiry.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Enquiry not found." } },
        { status: 404 }
      );
    }

    // Atomic Transaction: Update Contact Enquiry Status + Mandatory Audit Record
    const updated = await prisma.$transaction(async (tx) => {
      const e = await tx.contactEnquiry.update({
        where: { id },
        data: {
          status,
          ...(assignedTo !== undefined ? { assignedTo } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "CONTACT_ENQUIRY_STATUS_UPDATED",
          entityType: "ContactEnquiry",
          entityId: id,
          details: {
            previousStatus: existing.status,
            newStatus: status,
            assignedTo,
          },
        },
      });

      return e;
    });

    return NextResponse.json({ success: true, data: { enquiry: updated } });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED" } }, { status: 401 });
    }
    if (error.message === "FORBIDDEN") {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN" } }, { status: 403 });
    }
    console.error("Enquiry PATCH error:", error);
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR" } }, { status: 500 });
  }
}
