import { NextResponse } from "next/server";
import { draftMode } from "next/headers";
import { requireAuth } from "@/lib/auth";
import { readJsonBody } from "@/lib/readJsonBody";
import { handleAdminError } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

export async function GET() {
  const { isEnabled } = draftMode();
  return NextResponse.json({ success: true, data: { previewEnabled: isEnabled } });
}

export async function POST(request) {
  try {
    const parsed = await readJsonBody(request, 16 * 1024);
    const enable = parsed.ok ? Boolean(parsed.data?.enable) : true;

    if (enable) {
      await requireAuth();
      draftMode().enable();
    } else {
      draftMode().disable();
    }

    return NextResponse.json({
      success: true,
      data: { previewEnabled: enable },
    });
  } catch (error) {
    return handleAdminError(error, "CMS Preview");
  }
}
