import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { contactEnquirySubmissionSchema } from "@/lib/validations";
import { generateReferenceCode } from "@/lib/referenceCode";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    // 1. Client IP & Trusted Proxy Extraction
    const ipAddress = getClientIp(request);

    // Rate Limiting (max 10 requests / 60 seconds per IP)
    const rateCheck = checkRateLimit(`contact_${ipAddress}`, 10, 60000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many inquiries submitted from this network. Please wait a moment before trying again.",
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
    const validationResult = contactEnquirySubmissionSchema.safeParse(body);
    if (!validationResult.success) {
      const issues = validationResult.error?.issues || validationResult.error?.errors || [];
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "The submitted contact inquiry payload is invalid.",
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
    if (data.honeypot && data.honeypot.trim().length > 0) {
      return NextResponse.json(
        {
          success: true,
          data: {
            referenceCode: generateReferenceCode("TC"),
            name: data.name,
            status: "NEW",
          },
        },
        { status: 201 }
      );
    }

    // 4. Duplicate Submission Guard (Deduplicate submissions within 10s window)
    const recentDuplicate = await prisma.contactEnquiry.findFirst({
      where: {
        phone: data.phone,
        message: data.message,
        createdAt: { gte: new Date(Date.now() - 10000) },
      },
    });

    const clinicWhatsAppNumber = "919999086100";
    const waText = (refCode) =>
      `*General Enquiry — Truly Derma Clinic*\n\n` +
      `🔖 *Ref ID:* ${refCode}\n` +
      `👤 *Name:* ${data.name}\n` +
      `📞 *Phone:* ${data.phone}\n` +
      (data.subject ? `📌 *Subject:* ${data.subject}\n` : "") +
      `📝 *Message:* ${data.message}\n\n` +
      `_Saved & verified via Truly Derma Contact Portal_`;

    if (recentDuplicate) {
      return NextResponse.json(
        {
          success: true,
          data: {
            id: recentDuplicate.id,
            referenceCode: recentDuplicate.referenceCode,
            name: recentDuplicate.name,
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

    // 5. Generate unique reference code
    let referenceCode = generateReferenceCode("TC");
    let exists = await prisma.contactEnquiry.findUnique({ where: { referenceCode } });
    while (exists) {
      referenceCode = generateReferenceCode("TC");
      exists = await prisma.contactEnquiry.findUnique({ where: { referenceCode } });
    }

    // 6. Store in database
    const enquiry = await prisma.contactEnquiry.create({
      data: {
        referenceCode,
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        subject: data.subject || null,
        message: data.message,
        status: "NEW",
        source: "WEBSITE_CONTACT_PAGE",
      },
    });

    // 7. Audit log (sanitized)
    await prisma.auditLog.create({
      data: {
        action: "PUBLIC_CONTACT_ENQUIRY_CREATED",
        entityType: "ContactEnquiry",
        entityId: enquiry.id,
        details: { referenceCode },
        ipAddress,
      },
    }).catch(() => {});

    return NextResponse.json(
      {
        success: true,
        data: {
          id: enquiry.id,
          referenceCode: enquiry.referenceCode,
          name: enquiry.name,
          status: enquiry.status,
          whatsAppContinuationUrl: `https://wa.me/${clinicWhatsAppNumber}?text=${encodeURIComponent(
            waText(referenceCode)
          )}`,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Contact Enquiry API error:", error?.message || "Internal error");
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Unable to submit inquiry at this moment. Please try again.",
        },
      },
      { status: 500 }
    );
  }
}
