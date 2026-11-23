import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { bookingSubmissionSchema } from "@/lib/validations";
import { generateReferenceCode } from "@/lib/referenceCode";

export async function POST(request) {
  try {
    const body = await request.json();

    // 1. Zod Validation
    const validationResult = bookingSubmissionSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "The submitted booking payload is invalid.",
            details: validationResult.error.errors.map((e) => ({
              field: e.path.join("."),
              message: e.message,
            })),
          },
        },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // 2. Honeypot Anti-Spam Check
    if (data.honeypot && data.honeypot.length > 0) {
      // Silently accept without saving to thwart bot scraping
      return NextResponse.json(
        {
          success: true,
          data: {
            referenceCode: generateReferenceCode("TD"),
            patientName: data.patientName,
            status: "NEW",
          },
        },
        { status: 201 }
      );
    }

    // 3. Generate unique reference code
    let referenceCode = generateReferenceCode("TD");
    // Ensure collision avoidance
    let exists = await prisma.booking.findUnique({ where: { referenceCode } });
    while (exists) {
      referenceCode = generateReferenceCode("TD");
      exists = await prisma.booking.findUnique({ where: { referenceCode } });
    }

    // 4. Capture Client IP safely
    const forwarded = request.headers.get("x-forwarded-for");
    const ipAddress = forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1";

    // 5. Store in database
    const booking = await prisma.booking.create({
      data: {
        referenceCode,
        patientName: data.patientName,
        phone: data.phone,
        email: data.email || null,
        branchName: data.branchName,
        treatmentName: data.treatmentName,
        preferredDate: data.preferredDate || null,
        timeSlot: data.timeSlot || null,
        concerns: data.concerns || null,
        consent: data.consent,
        status: "NEW",
        source: "WEBSITE_BOOKING_MODAL",
      },
    });

    // 6. Log audit entry
    await prisma.auditLog.create({
      data: {
        action: "PUBLIC_BOOKING_CREATED",
        entityType: "Booking",
        entityId: booking.id,
        details: { referenceCode, phone: data.phone, branch: data.branchName },
        ipAddress,
      },
    }).catch(() => {});

    // 7. Format WhatsApp message text
    const clinicWhatsAppNumber = "919999086100";
    const waText =
      `*Consultation Request — Truly Derma Clinic*\n\n` +
      `🔖 *Ref ID:* ${referenceCode}\n` +
      `👤 *Patient:* ${data.patientName}\n` +
      `📞 *Phone:* ${data.phone}\n` +
      `🏥 *Clinic Location:* ${data.branchName}\n` +
      `✨ *Treatment:* ${data.treatmentName}\n` +
      `📅 *Preferred Date:* ${data.preferredDate || "Earliest Available"}\n` +
      `⏰ *Time Slot:* ${data.timeSlot || "Not specified"}\n` +
      (data.concerns ? `📝 *Notes:* ${data.concerns}\n\n` : `\n`) +
      `_Saved & verified via Truly Derma Online Portal_`;

    const whatsAppContinuationUrl = `https://wa.me/${clinicWhatsAppNumber}?text=${encodeURIComponent(
      waText
    )}`;

    return NextResponse.json(
      {
        success: true,
        data: {
          id: booking.id,
          referenceCode: booking.referenceCode,
          patientName: booking.patientName,
          status: booking.status,
          whatsAppContinuationUrl,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Booking API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Unable to process appointment request at this moment. Please try again.",
        },
      },
      { status: 500 }
    );
  }
}
