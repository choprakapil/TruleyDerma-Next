import { NextResponse } from "next/server";
import { revokeCurrentSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await revokeCurrentSession();
    return NextResponse.json({
      success: true,
      data: { message: "Successfully logged out." },
    });
  } catch (error) {
    console.error("Logout API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: { code: "LOGOUT_FAILED", message: "Failed to log out cleanly." },
      },
      { status: 500 }
    );
  }
}
