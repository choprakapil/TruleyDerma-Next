import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { loginSchema } from "@/lib/validations";
import { verifyPassword, createSession } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

// Standard pre-computed 12-round bcrypt hash used for constant-time comparisons
// to defeat timing-attack based user enumeration on nonexistent or inactive accounts.
const DUMMY_HASH = "$2a$12$e8rGgX1O.hM1F5C0aYmSg.4p1mK1qU9x6x0F4x8b3w4Z7y1K9v0W6";
const MAX_BODY_BYTES = 100 * 1024; // 100KB payload limit

export async function POST(request) {
  try {
    // 1. IP extraction via trusted proxy
    const ipAddress = getClientIp(request);

    // IP-Level Rate Limiting (5 attempts / 60 seconds)
    const ipRateCheck = checkRateLimit(`login_ip_${ipAddress}`, 5, 60000);
    if (!ipRateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many failed login attempts from this network. Please wait 60 seconds before trying again.",
          },
        },
        {
          status: 429,
          headers: { "Retry-After": String(ipRateCheck.retryAfter) },
        }
      );
    }

    // 2. Request Body Size Enforcement (100KB) & Malformed JSON Protection
    const rawBody = await request.text();
    const bodySize = Buffer.byteLength(rawBody, "utf8");

    if (bodySize > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: "Request payload exceeds the maximum allowed limit of 100KB.",
          },
        },
        { status: 413 }
      );
    }

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "MALFORMED_JSON",
            message: "Malformed JSON syntax in request body.",
          },
        },
        { status: 400 }
      );
    }

    // 3. Schema Validation
    const validationResult = loginSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid email or password format.",
          },
        },
        { status: 400 }
      );
    }

    const { email, password } = validationResult.data;
    const normalizedEmail = email.toLowerCase();

    // 4. Account-Aware Rate Limiting (5 attempts / 60 seconds per targeted email)
    const accountRateCheck = checkRateLimit(`login_account_${normalizedEmail}`, 5, 60000);
    if (!accountRateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many failed login attempts for this account. Please wait 60 seconds before trying again.",
          },
        },
        {
          status: 429,
          headers: { "Retry-After": String(accountRateCheck.retryAfter) },
        }
      );
    }

    // 5. User Lookup & Timing-Attack Mitigation
    const user = await prisma.adminUser.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || !user.isActive) {
      // Execute genuine bcrypt comparison against dummy hash to ensure constant response time
      await verifyPassword(password, DUMMY_HASH);

      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password.",
          },
        },
        { status: 401 }
      );
    }

    // 6. Verify Password
    const isMatch = await verifyPassword(password, user.passwordHash);
    if (!isMatch) {
      // Log failed attempt without logging password or tokens
      await prisma.auditLog.create({
        data: {
          action: "FAILED_LOGIN_ATTEMPT",
          entityType: "AdminUser",
          entityId: user.id,
          details: { email: user.email },
          ipAddress,
        },
      }).catch((err) => {
        console.error("CRITICAL: Audit log failure for failed login attempt:", err?.message || err);
      });

      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password.",
          },
        },
        { status: 401 }
      );
    }

    // 7. Create session & HTTP-only cookie
    await createSession(user.id);

    // Audit log successful login
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "SUCCESSFUL_LOGIN",
        entityType: "AdminUser",
        entityId: user.id,
        ipAddress,
      },
    }).catch((err) => {
      console.error("CRITICAL: Audit log failure for successful login:", err?.message || err);
    });

    return NextResponse.json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
    });
  } catch (error) {
    console.error("Login API error:", error?.message || "Internal error");
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "An internal server error occurred.",
        },
      },
      { status: 500 }
    );
  }
}
