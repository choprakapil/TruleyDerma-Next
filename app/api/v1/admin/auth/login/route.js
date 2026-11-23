import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { loginSchema } from "@/lib/validations";
import { verifyPassword, createSession } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST(request) {
  try {
    // 1. IP extraction & Login Rate Limiting (5 attempts / 60 seconds)
    const forwarded = request.headers.get("x-forwarded-for");
    const ipAddress =
      request.headers.get("x-real-ip") || (forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1");

    const rateCheck = checkRateLimit(`login_${ipAddress}`, 5, 60000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many failed login attempts. Please wait 60 seconds before trying again.",
          },
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfter) },
        }
      );
    }

    const body = await request.json();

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

    const user = await prisma.adminUser.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user || !user.isActive) {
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

    const isMatch = await verifyPassword(password, user.passwordHash);
    if (!isMatch) {
      // Log failed attempt
      await prisma.auditLog.create({
        data: {
          action: "FAILED_LOGIN_ATTEMPT",
          entityType: "AdminUser",
          entityId: user.id,
          details: { email: user.email },
          ipAddress,
        },
      }).catch(() => {});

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

    // Create session & HTTP-only cookie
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
    }).catch(() => {});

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
    console.error("Login API error:", error);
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
