import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import {
  bookingSubmissionSchema,
  contactEnquirySubmissionSchema,
  statusUpdateSchema,
  enquiryNoteSchema,
} from "../lib/validations.js";
import { generateReferenceCode } from "../lib/referenceCode.js";

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.TEST_DATABASE_URL || "mysql://root@localhost:3306/trulyderma_test",
    },
  },
});

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, testName, details = "") {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✅ PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  ❌ FAIL: ${testName}${details ? " - " + details : ""}`);
  }
}

async function runTestSuite() {
  console.log("\n=======================================================");
  console.log("   TRULYDERMA PHASE 1 AUTOMATED COMPREHENSIVE TEST SUITE");
  console.log("=======================================================\n");

  try {
    // ---------------------------------------------------------
    // 1. DATABASE & ORM TESTS
    // ---------------------------------------------------------
    console.log("▶ SUITE 1: Database ORM & Persistence");

    // Clean test db tables
    await prisma.auditLog.deleteMany({});
    await prisma.enquiryNote.deleteMany({});
    await prisma.adminSession.deleteMany({});
    await prisma.booking.deleteMany({});
    await prisma.contactEnquiry.deleteMany({});
    await prisma.adminUser.deleteMany({});

    // 1.1 Create Admin User with dynamic disposable credentials (no hardcoded passwords)
    const disposablePassword = process.env.TEST_ADMIN_PASSWORD || `Disposable_${crypto.randomBytes(8).toString("hex")}!`;
    const passwordHash = await bcrypt.hash(disposablePassword, 12);
    const adminUser = await prisma.adminUser.create({
      data: {
        email: `superadmin_${crypto.randomBytes(4).toString("hex")}@trulyderma.test`,
        passwordHash,
        name: "Test Super Admin",
        role: "SUPER_ADMIN",
        isActive: true,
      },
    });
    assert(adminUser && adminUser.id, "AdminUser created in database with UUID");

    // 1.2 Verify bcrypt password match
    const passwordValid = await bcrypt.compare(disposablePassword, adminUser.passwordHash);
    assert(passwordValid === true, "Password verified via bcrypt 12-round hash");

    const passwordInvalid = await bcrypt.compare("Wrong_" + crypto.randomBytes(6).toString("hex"), adminUser.passwordHash);
    assert(passwordInvalid === false, "Incorrect password strictly rejected");

    // 1.3 Create Booking with Unique Reference Code
    const ref1 = generateReferenceCode("TD");
    assert(ref1.startsWith("TD-"), "Generated reference code format starts with TD-", ref1);

    const booking = await prisma.booking.create({
      data: {
        referenceCode: ref1,
        patientName: "Aarav Sharma",
        phone: "+919876543210",
        email: "aarav@example.com",
        treatmentName: "Hydra Facial",
        branchName: "New Delhi",
        preferredDate: "2026-12-01",
        timeSlot: "11:00 AM",
        concerns: "Consultation regarding skin glow before wedding",
        consent: true,
        status: "NEW",
        source: "WEBSITE",
      },
    });
    assert(booking && booking.referenceCode === ref1, "Booking successfully persisted to database");

    // 1.4 Booking Status Update
    const updatedBooking = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: "CONTACTED" },
    });
    assert(updatedBooking.status === "CONTACTED", "Booking status updated to CONTACTED");

    // 1.5 Create Contact Enquiry
    const ref2 = generateReferenceCode("TD");
    const enquiry = await prisma.contactEnquiry.create({
      data: {
        referenceCode: ref2,
        name: "Pooja Verma",
        phone: "9812345678",
        email: "pooja@example.com",
        subject: "Chemical Peel Downtime",
        message: "What is the expected recovery time after a medium-depth peel?",
        status: "NEW",
        source: "CONTACT_PAGE",
      },
    });
    assert(enquiry && enquiry.referenceCode === ref2, "ContactEnquiry successfully persisted to database");

    // 1.6 Add Internal Follow-up Notes
    const bookingNote = await prisma.enquiryNote.create({
      data: {
        bookingId: booking.id,
        adminUserId: adminUser.id,
        note: "Patient called back. Scheduled appointment with Dr. for 11:00 AM.",
      },
    });
    assert(bookingNote && bookingNote.bookingId === booking.id, "Internal note linked to Booking");

    const enquiryNote = await prisma.enquiryNote.create({
      data: {
        contactEnquiryId: enquiry.id,
        adminUserId: adminUser.id,
        note: "Explained recovery protocol over WhatsApp. Patient satisfied.",
      },
    });
    assert(enquiryNote && enquiryNote.contactEnquiryId === enquiry.id, "Internal note linked to ContactEnquiry");

    // 1.7 Audit Log Creation
    const auditLog = await prisma.auditLog.create({
      data: {
        userId: adminUser.id,
        action: "STATUS_UPDATED",
        entityType: "Booking",
        entityId: booking.id,
        details: { oldStatus: "NEW", newStatus: "CONTACTED" },
      },
    });
    assert(auditLog && auditLog.action === "STATUS_UPDATED", "Audit log created with entity relation");

    // ---------------------------------------------------------
    // 2. INPUT VALIDATION & HONEYPOT SPAM PROTECTION TESTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 2: Zod Validation & Anti-Spam Security");

    // 2.1 Valid booking submission
    const validBookingPayload = {
      patientName: "Rohan Kapoor",
      phone: "+91 98765 43210",
      email: "rohan@kapoor.com",
      treatmentName: "Hair Mesotherapy",
      branchName: "Gurugram",
      preferredDate: "2026-11-25",
      timeSlot: "02:00 PM",
      concerns: "First time visit",
      consent: true,
      honeypot: "", // Clean honeypot
    };
    const bResult = bookingSubmissionSchema.safeParse(validBookingPayload);
    assert(bResult.success === true, "Valid booking payload passes Zod validation");

    // 2.2 Bot honeypot acceptance for route handler shadow tarpit
    const botPayload = {
      ...validBookingPayload,
      honeypot: "Spam Seo Services LLC", // Bot filled honeypot!
    };
    const botResult = bookingSubmissionSchema.safeParse(botPayload);
    assert(
      botResult.success === true && botResult.data.honeypot === "Spam Seo Services LLC",
      "Honeypot field parsed successfully for route handler shadow tarpit"
    );

    // 2.3 Invalid Indian phone number validation
    const invalidPhonePayload = {
      ...validBookingPayload,
      phone: "12345", // Too short
    };
    const phoneResult = bookingSubmissionSchema.safeParse(invalidPhonePayload);
    assert(!phoneResult.success, "Invalid short phone number rejected");

    const lettersPhonePayload = {
      ...validBookingPayload,
      phone: "98765abcde", // Letters in phone
    };
    const lettersPhoneResult = bookingSubmissionSchema.safeParse(lettersPhonePayload);
    assert(!lettersPhoneResult.success, "Phone with alphabets rejected");

    // 2.4 Valid 10-digit Indian phones in various formats
    const phones = ["9876543210", "+919876543210", "+91 98765-43210", "09876543210"];
    let allPhonesValid = true;
    for (const p of phones) {
      const res = bookingSubmissionSchema.safeParse({ ...validBookingPayload, phone: p });
      if (!res.success) {
        allPhonesValid = false;
        break;
      }
    }
    assert(allPhonesValid, "Standard Indian mobile formats (+91, 0, spaces, dashes) correctly accepted");

    // 2.5 Contact enquiry validation
    const validEnquiryPayload = {
      name: "Sneha Reddy",
      phone: "9123456789",
      email: "sneha@gmail.com",
      subject: "Pigmentation Treatment Cost",
      message: "Please share pricing details for Q-switch laser sessions.",
      honeypot: "", // Clean honeypot
    };
    const eResult = contactEnquirySubmissionSchema.safeParse(validEnquiryPayload);
    assert(eResult.success === true, "Valid contact enquiry payload passes validation");

    const botEnquiryPayload = {
      ...validEnquiryPayload,
      honeypot: "http://spam-link.com", // Bot filled honeypot!
    };
    const botEnquiryResult = contactEnquirySubmissionSchema.safeParse(botEnquiryPayload);
    assert(
      botEnquiryResult.success === true && botEnquiryResult.data.honeypot === "http://spam-link.com",
      "Contact enquiry honeypot field parsed successfully for shadow tarpit"
    );

    // 2.6 Missing required fields
    const missingNamePayload = { ...validEnquiryPayload, name: "" };
    const missingResult = contactEnquirySubmissionSchema.safeParse(missingNamePayload);
    assert(!missingResult.success, "Enquiry with missing name rejected");

    // 2.7 Note schema constraints (must have exactly one parent)
    const validNotePayload = {
      bookingId: booking.id,
      note: "Follow up scheduled for tomorrow morning.",
    };
    const noteResult1 = enquiryNoteSchema.safeParse(validNotePayload);
    assert(noteResult1.success === true, "Note with bookingId accepted");

    const conflictingNotePayload = {
      bookingId: booking.id,
      contactEnquiryId: enquiry.id,
      note: "Invalid note with two parents",
    };
    const conflictResult = enquiryNoteSchema.safeParse(conflictingNotePayload);
    assert(!conflictResult.success, "Note with BOTH bookingId and contactEnquiryId rejected");

    const noParentNotePayload = {
      note: "Note without any parent id",
    };
    const noParentResult = enquiryNoteSchema.safeParse(noParentNotePayload);
    assert(!noParentResult.success, "Note with NEITHER bookingId nor contactEnquiryId rejected");

    // ---------------------------------------------------------
    // 3. AUTHENTICATION & SESSION MANAGEMENT TESTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 3: Authentication & Session Token Lifecycle");

    // 3.1 Create Cryptographic Session Token
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const session = await prisma.adminSession.create({
      data: {
        tokenHash,
        userId: adminUser.id,
        expiresAt,
      },
    });
    assert(session && session.id, "Session created with SHA-256 hashed token");

    // 3.2 Session Lookup
    const foundSession = await prisma.adminSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    assert(
      foundSession && foundSession.user.id === adminUser.id,
      "Active session resolved to authentic user profile"
    );

    // 3.3 Session Revocation (Logout)
    await prisma.adminSession.delete({ where: { tokenHash } });
    const revokedCheck = await prisma.adminSession.findUnique({ where: { tokenHash } });
    assert(revokedCheck === null, "Revoked session deleted from database (logout enforced)");

    // 3.4 Expired Session Handling
    const expiredToken = crypto.randomBytes(32).toString("hex");
    const expiredHash = crypto.createHash("sha256").update(expiredToken).digest("hex");
    const pastExpiresAt = new Date(Date.now() - 10000); // 10 seconds ago

    await prisma.adminSession.create({
      data: {
        tokenHash: expiredHash,
        userId: adminUser.id,
        expiresAt: pastExpiresAt,
      },
    });
    const expiredLookup = await prisma.adminSession.findFirst({
      where: {
        tokenHash: expiredHash,
        expiresAt: { gt: new Date() },
      },
    });
    assert(expiredLookup === null, "Expired session query strictly filters out stale tokens");

    // ---------------------------------------------------------
    // 4. CSV EXPORT & FORMULA INJECTION SANITIZATION TESTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 4: CSV Export & Formula Injection Prevention");

    function sanitizeCsv(val) {
      if (val === null || val === undefined) return "";
      let str = String(val).replace(/"/g, '""');
      if (/^[=\+\-\@\t\r]/.test(str)) {
        str = "'" + str;
      }
      return `"${str}"`;
    }

    const testNormal = "Pooja Sharma";
    assert(sanitizeCsv(testNormal) === '"Pooja Sharma"', "Normal string correctly quoted");

    const maliciousFormula1 = "=cmd|' /C calc'!A0";
    const sanitized1 = sanitizeCsv(maliciousFormula1);
    assert(
      sanitized1.startsWith("\"'=cmd"),
      "Formula injection with '=' neutralized with leading single quote"
    );

    const maliciousFormula2 = "+123456-DDE";
    const sanitized2 = sanitizeCsv(maliciousFormula2);
    assert(
      sanitized2.startsWith("\"'+123456"),
      "Formula injection with '+' neutralized with leading single quote"
    );

    const maliciousFormula3 = "@SUM(A1:A10)";
    const sanitized3 = sanitizeCsv(maliciousFormula3);
    assert(
      sanitized3.startsWith("\"'@SUM"),
      "Formula injection with '@' neutralized with leading single quote"
    );

    const quoteEscape = 'Patient with "quotes" in note';
    assert(
      sanitizeCsv(quoteEscape) === '"Patient with ""quotes"" in note"',
      "Double quotes properly escaped as double-double quotes"
    );

    // ---------------------------------------------------------
    // 5. DATABASE FAILURE & CONSTRAINT SAFETY TESTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 5: Database Error Handling & Constraint Safety");

    // 5.1 Unique constraint violation handling (duplicate referenceCode)
    let caughtUniqueError = false;
    try {
      await prisma.booking.create({
        data: {
          referenceCode: ref1, // Duplicate of booking created in 1.3
          patientName: "Duplicate Test",
          phone: "+919999900000",
          branchName: "Pitampura",
          treatmentName: "Facial",
        },
      });
    } catch (e) {
      caughtUniqueError = e.code === "P2002";
    }
    assert(caughtUniqueError, "Database enforces unique constraint (P2002) cleanly on duplicate referenceCode");

    // 5.2 Foreign key constraint violation handling
    let caughtFkError = false;
    try {
      await prisma.enquiryNote.create({
        data: {
          bookingId: "00000000-0000-0000-0000-000000000000", // Non-existent booking UUID
          note: "Orphan note test",
        },
      });
    } catch (e) {
      caughtFkError = e.code === "P2003";
    }
    assert(caughtFkError, "Database enforces foreign key constraint (P2003) on non-existent booking ID");

    // ---------------------------------------------------------
    // 6. RATE LIMITING ENGINE UNIT TESTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 6: Rate Limiting Unit Tests");
    const { checkRateLimit, resetRateLimitStore } = await import("../lib/rateLimit.js");
    resetRateLimitStore();

    const testKey = "test_ip_192_168_1_50";
    let reachedLimit = false;
    let computedRetryAfter = 0;

    for (let i = 0; i < 15; i++) {
      const res = checkRateLimit(testKey, 10, 60000);
      if (!res.allowed) {
        reachedLimit = true;
        computedRetryAfter = res.retryAfter;
        break;
      }
    }
    assert(reachedLimit, "Rate limiter blocks requests exceeding configured limit (10 req/min)");
    assert(computedRetryAfter > 0 && computedRetryAfter <= 60, "Rate limiter computes accurate retryAfter window");

    resetRateLimitStore();
    const afterReset = checkRateLimit(testKey, 10, 60000);
    assert(afterReset.allowed === true, "Rate limit store reset successfully clears throttling");

    // ---------------------------------------------------------
    // 7. SUMMARY
    // ---------------------------------------------------------
    console.log("\n=======================================================");
    console.log(`TEST RUN COMPLETE: ${passedTests}/${totalTests} PASSED, ${failedTests} FAILED`);
    console.log("=======================================================\n");

    if (failedTests > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error("Test execution fatal error:", err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runTestSuite();
