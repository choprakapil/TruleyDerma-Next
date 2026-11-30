import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { enquiryNoteSchema } from "@/lib/validations";

export async function POST(request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "RECEPTION_STAFF"]);
    const body = await request.json();

    const validation = enquiryNoteSchema.safeParse(body);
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

    const { bookingId, contactEnquiryId, note } = validation.data;

    // Verify parent existence
    if (bookingId) {
      const bExists = await prisma.booking.findUnique({ where: { id: bookingId } });
      if (!bExists) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Referenced booking does not exist." } },
          { status: 404 }
        );
      }
    }

    if (contactEnquiryId) {
      const cExists = await prisma.contactEnquiry.findUnique({ where: { id: contactEnquiryId } });
      if (!cExists) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Referenced contact enquiry does not exist." } },
          { status: 404 }
        );
      }
    }

    // Atomic Transaction: Create Enquiry Note + Mandatory Audit Record
    const createdNote = await prisma.$transaction(async (tx) => {
      const noteRecord = await tx.enquiryNote.create({
        data: {
          bookingId: bookingId || null,
          contactEnquiryId: contactEnquiryId || null,
          adminUserId: user.id,
          note,
        },
        include: {
          adminUser: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "NOTE_ADDED",
          entityType: bookingId ? "Booking" : "ContactEnquiry",
          entityId: bookingId || contactEnquiryId,
          details: { noteLength: note.length },
        },
      });

      return noteRecord;
    });

    return NextResponse.json({ success: true, data: { note: createdNote } }, { status: 201 });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED" } }, { status: 401 });
    }
    if (error.message === "FORBIDDEN") {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN" } }, { status: 403 });
    }
    console.error("Enquiry Note POST error:", error);
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR" } }, { status: 500 });
  }
}
