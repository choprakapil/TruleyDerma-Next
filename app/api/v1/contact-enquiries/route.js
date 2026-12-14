import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { contactEnquirySubmissionSchema } from "@/lib/validations";
import { generateReferenceCode } from "@/lib/referenceCode";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { readJsonBody } from "@/lib/readJsonBody";
import { getSiteBundle } from "@/lib/cms";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 100 * 1024; // 100KB payload limit

export async function POST(request) {
  let idempotencyKey = null;
  let payloadHash = null;
  const { clinicContact, messagesContent } = await getSiteBundle();
  const clinicWhatsAppNumber = clinicContact?.whatsapp || messagesContent?.whatsApp?.clinicNumber || "917591055566";
  const waText = (refCode) =>
    messagesContent?.whatsApp?.contactMessage?.replace("{referenceCode}", refCode) ||
    `Hello Truly Derma Clinic, I have submitted a general enquiry on your website. My Reference Code is: ${refCode}.`;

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

    // 2. Enforce the body limit while streaming; never buffer an unbounded body.
    const parsedBody = await readJsonBody(request, MAX_BODY_BYTES);
    if (!parsedBody.ok) {
      return NextResponse.json(
        { success: false, error: { code: parsedBody.code, message: parsedBody.message } },
        { status: parsedBody.status }
      );
    }
    const body = parsedBody.data;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_FAILED", message: "The request body must be a JSON object." } },
        { status: 400 }
      );
    }

    // The header is authoritative when present, but must pass the same UUID validation.
    const headerKey = request.headers.get("x-idempotency-key");
    if (headerKey !== null && headerKey !== body.idempotencyKey) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_IDEMPOTENCY_KEY", message: "The idempotency header and body key must match." } },
        { status: 400 }
      );
    }

    // 3. Server-Side Zod Validation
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

    // 4. Honeypot Anti-Spam Check (Tarpit / Shadow Drop)
    if (data.honeypot && data.honeypot.trim().length > 0) {
      return NextResponse.json(
        {
          success: true,
          data: {
            referenceCode: generateReferenceCode("TC"),
            status: "NEW",
          },
        },
        { status: 201 }
      );
    }

    // 5. Client Idempotency Key & Canonical Payload Hash
    const clientKey = headerKey ?? body.idempotencyKey;
    idempotencyKey = clientKey;

    const canonicalPayload = {
      name: data.name,
      phone: data.phone,
      email: data.email || null,
      subject: data.subject || null,
      message: data.message,
    };
    payloadHash = crypto
      .createHash("sha256")
      .update(JSON.stringify(canonicalPayload))
      .digest("hex");

    // Check for prior submission with identical idempotency key
    const existingEnquiry = await prisma.contactEnquiry.findUnique({
      where: { idempotencyKey },
    });

    if (existingEnquiry) {
      // If same key but different payload -> HTTP 409 Conflict
      if (existingEnquiry.payloadHash && existingEnquiry.payloadHash !== payloadHash) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "IDEMPOTENCY_KEY_REUSE_WITH_DIFFERENT_PAYLOAD",
              message: "This idempotency key has already been used with different enquiry details.",
            },
          },
          { status: 409 }
        );
      }

      // If same key and identical payload -> HTTP 200 Duplicate Response
      return NextResponse.json(
        {
          success: true,
          data: {
            id: existingEnquiry.id,
            referenceCode: existingEnquiry.referenceCode,
            name: existingEnquiry.name,
            status: existingEnquiry.status,
            isDuplicate: true,
            whatsAppContinuationUrl: `https://wa.me/${clinicWhatsAppNumber}?text=${encodeURIComponent(
              waText(existingEnquiry.referenceCode)
            )}`,
          },
        },
        { status: 200 }
      );
    }

    // 6. Bounded Reference Code Generation (max 5 attempts)
    let referenceCode = null;
    const MAX_REF_RETRIES = 5;
    for (let attempt = 1; attempt <= MAX_REF_RETRIES; attempt++) {
      const candidate = generateReferenceCode("TC");
      const exists = await prisma.contactEnquiry.findUnique({ where: { referenceCode: candidate } });
      if (!exists) {
        referenceCode = candidate;
        break;
      }
    }

    if (!referenceCode) {
      console.error("CRITICAL: Failed to generate a unique contact reference code after 5 attempts");
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "REFERENCE_CODE_GENERATION_FAILED",
            message: "Unable to allocate a unique enquiry reference. Please try submitting again.",
          },
        },
        { status: 500 }
      );
    }

    // 7. Atomic Transaction: Persist ContactEnquiry + Mandatory Audit Record
    // If audit logging fails, the mutation rolls back cleanly
    const enquiry = await prisma.$transaction(async (tx) => {
      const created = await tx.contactEnquiry.create({
        data: {
          referenceCode,
          idempotencyKey,
          payloadHash,
          name: data.name,
          phone: data.phone,
          email: data.email || null,
          subject: data.subject || null,
          message: data.message,
          status: "NEW",
          source: "WEBSITE_CONTACT_PAGE",
        },
      });

      await tx.auditLog.create({
        data: {
          action: "PUBLIC_CONTACT_ENQUIRY_CREATED",
          entityType: "ContactEnquiry",
          entityId: created.id,
          details: { referenceCode },
          ipAddress,
        },
      });

      return created;
    });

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
    // 8. Concurrent Race Condition Handler: Catch Database Unique Constraint Collision
    if (error?.code === "P2002") {
      const targetStr = String(error?.meta?.target || "") + " " + String(error?.message || "");

      if (idempotencyKey && targetStr.includes("idempotencyKey")) {
        const concurrentEnquiry = await prisma.contactEnquiry.findUnique({
          where: { idempotencyKey },
        });
        if (concurrentEnquiry) {
          if (concurrentEnquiry.payloadHash && concurrentEnquiry.payloadHash !== payloadHash) {
            return NextResponse.json(
              {
                success: false,
                error: {
                  code: "IDEMPOTENCY_KEY_REUSE_WITH_DIFFERENT_PAYLOAD",
                  message: "This idempotency key has already been used with different enquiry details.",
                },
              },
              { status: 409 }
            );
          }
          return NextResponse.json(
            {
              success: true,
              data: {
                id: concurrentEnquiry.id,
                referenceCode: concurrentEnquiry.referenceCode,
                name: concurrentEnquiry.name,
                status: concurrentEnquiry.status,
                isDuplicate: true,
                whatsAppContinuationUrl: `https://wa.me/${clinicWhatsAppNumber}?text=${encodeURIComponent(
                  waText(concurrentEnquiry.referenceCode)
                )}`,
              },
            },
            { status: 200 }
          );
        }
      }

      if (targetStr.includes("referenceCode")) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "REFERENCE_CODE_COLLISION",
              message: "A reference code collision occurred. Please retry your submission.",
            },
          },
          { status: 500 }
        );
      }
    }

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
