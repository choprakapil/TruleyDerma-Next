import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { bookingSubmissionSchema } from "@/lib/validations";
import { generateReferenceCode } from "@/lib/referenceCode";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    // 1. Client IP & Trusted Proxy Extraction
    const ipAddress = getClientIp(request);

    // Rate Limiting (max 10 requests / 60 seconds per IP)
    const rateCheck = checkRateLimit(`booking_${ipAddress}`, 10, 60000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many booking requests from this network. Please wait a moment before trying again.",
          },
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfter) },
        }
      );
    }

    const body = await request.json();

    // 2. Server-Side Zod Validation
    const validationResult = bookingSubmissionSchema.safeParse(body);
    if (!validationResult.success) {
      const issues = validationResult.error?.issues || validationResult.error?.errors || [];
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "The submitted booking payload is invalid.",
            details: issues.map((e) => ({
              field: Array.isArray(e.path) ? e.path.join(".") : String(e.path),
              message: e.message,
            })),
          },
        },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // 3. Honeypot Anti-Spam Check (Tarpit / Shadow Drop)
    // If bot filled the hidden honeypot input, simulate success without writing to database
    if (data.honeypot && data.honeypot.trim().length > 0) {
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

    // 4. Duplicate Submission Guard (Deduplicate submissions within 10s window)
    const recentDuplicate = await prisma.booking.findFirst({
      where: {
        phone: data.phone,
        treatmentName: data.treatmentName,
        createdAt: { gte: new Date(Date.now() - 10000) },
      },
    });

    // 5. Format WhatsApp message text
    const clinicWhatsAppNumber = "919999086100";
    const waText = (refCode) =>
      `*Consultation Request — Truly Derma Clinic*\n\n` +
      `🔖 *Ref ID:* ${refCode}\n` +
      `👤 *Patient:* ${data.patientName}\n` +
      `📞 *Phone:* ${data.phone}\n` +
      `🏥 *Clinic Location:* ${data.branchName}\n` +
      `✨ *Treatment:* ${data.treatmentName}\n` +
      `📅 *Preferred Date:* ${data.preferredDate || "Earliest Available"}\n` +
      `⏰ *Time Slot:* ${data.timeSlot || "Not specified"}\n` +
      (data.concerns ? `📝 *Notes:* ${data.concerns}\n\n` : `\n`) +
      `_Saved & verified via Truly Derma Online Portal_`;

    if (recentDuplicate) {
      return NextResponse.json(
        {
          success: true,
          data: {
            id: recentDuplicate.id,
            referenceCode: recentDuplicate.referenceCode,
            patientName: recentDuplicate.patientName,
            status: recentDuplicate.status,
            isDuplicate: true,
            whatsAppContinuationUrl: `https://wa.me/${clinicWhatsAppNumber}?text=${encodeURIComponent(
              waText(recentDuplicate.referenceCode)
            )}`,
          },
        },
        { status: 200 }
      );
    }

    // 6. Generate unique reference code
    let referenceCode = generateReferenceCode("TD");
    let exists = await prisma.booking.findUnique({ where: { referenceCode } });
    while (exists) {
      referenceCode = generateReferenceCode("TD");
      exists = await prisma.booking.findUnique({ where: { referenceCode } });
    }

    // 7. Store in database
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

    // 8. Log audit entry (sanitized metadata only)
    await prisma.auditLog.create({
      data: {
        action: "PUBLIC_BOOKING_CREATED",
        entityType: "Booking",
        entityId: booking.id,
        details: { referenceCode, branch: data.branchName },
        ipAddress,
      },
    }).catch(() => {});

    return NextResponse.json(
      {
        success: true,
        data: {
          id: booking.id,
          referenceCode: booking.referenceCode,
          patientName: booking.patientName,
          status: booking.status,
          whatsAppContinuationUrl: `https://wa.me/${clinicWhatsAppNumber}?text=${encodeURIComponent(
            waText(referenceCode)
          )}`,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    // Sanitize log output to prevent logging PII or internal stack
    console.error("Booking API error:", error?.message || "Internal error");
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
