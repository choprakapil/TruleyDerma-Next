import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

function sanitizeCsv(val) {
  if (val === null || val === undefined) return "";
  let str = String(val).replace(/"/g, '""');
  // Prevent CSV Formula Injection
  if (/^[=\+\-\@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str}"`;
}

export async function GET() {
  try {
    await requireAuth(["SUPER_ADMIN", "RECEPTION_STAFF"]);

    const bookings = await prisma.booking.findMany({
      orderBy: { createdAt: "desc" },
      take: 5000,
    });

    const headers = [
      "Reference Code",
      "Patient Name",
      "Phone",
      "Email",
      "Branch Location",
      "Treatment Procedure",
      "Preferred Date",
      "Time Slot",
      "Concerns / Notes",
      "Status",
      "Assigned To",
      "Created At",
    ];

    const rows = bookings.map((b) => [
      sanitizeCsv(b.referenceCode),
      sanitizeCsv(b.patientName),
      sanitizeCsv(b.phone),
      sanitizeCsv(b.email),
      sanitizeCsv(b.branchName),
      sanitizeCsv(b.treatmentName),
      sanitizeCsv(b.preferredDate),
      sanitizeCsv(b.timeSlot),
      sanitizeCsv(b.concerns),
      sanitizeCsv(b.status),
      sanitizeCsv(b.assignedTo),
      sanitizeCsv(b.createdAt.toISOString()),
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="trulyderma_bookings_${new Date()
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
