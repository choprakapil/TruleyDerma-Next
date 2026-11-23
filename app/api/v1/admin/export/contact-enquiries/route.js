import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

function sanitizeCsv(val) {
  if (val === null || val === undefined) return "";
  let str = String(val).replace(/"/g, '""');
  if (/^[=\+\-\@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str}"`;
}

export async function GET() {
  try {
    await requireAuth(["SUPER_ADMIN", "RECEPTION_STAFF"]);

    const enquiries = await prisma.contactEnquiry.findMany({
      orderBy: { createdAt: "desc" },
      take: 5000,
    });

    const headers = [
      "Reference Code",
      "Name",
      "Phone",
      "Email",
      "Subject",
      "Message",
      "Status",
      "Assigned To",
      "Created At",
    ];

    const rows = enquiries.map((e) => [
      sanitizeCsv(e.referenceCode),
      sanitizeCsv(e.name),
      sanitizeCsv(e.phone),
      sanitizeCsv(e.email),
      sanitizeCsv(e.subject),
      sanitizeCsv(e.message),
      sanitizeCsv(e.status),
      sanitizeCsv(e.assignedTo),
      sanitizeCsv(e.createdAt.toISOString()),
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="trulyderma_contact_enquiries_${new Date()
          .toISOString()
          .slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED" } }, { status: 401 });
    }
    if (error.message === "FORBIDDEN") {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN" } }, { status: 403 });
    }
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR" } }, { status: 500 });
  }
}
