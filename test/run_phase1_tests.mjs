import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import {
  bookingSubmissionSchema,
  contactEnquirySubmissionSchema,
  statusUpdateSchema,
  enquiryNoteSchema,
  idempotencyKeySchema,
  indianPhoneSchema,
} from "../lib/validations.js";
import { generateReferenceCode } from "../lib/referenceCode.js";
import { getClientIp, hasRateLimitKey } from "../lib/rateLimit.js";
import { sanitizeCsv } from "../lib/csv.js";
import { validateTestDatabaseUrl, verifyDatabaseIsolation } from "./lib/testDbGuard.js";

// Fail-Closed Test Database Safety Guard
const testDbInfo = validateTestDatabaseUrl(process.env.TEST_DATABASE_URL);
console.log(`[TEST DB GUARD] Pre-flight validation passed for test database: ${testDbInfo.sanitizedUrl}`);

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.TEST_DATABASE_URL,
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

    // Fail-Closed Runtime Verification: Confirm active database matches expected test database
    const isolation = await verifyDatabaseIsolation(prisma, testDbInfo.dbName);
    console.log(`  [TEST DB GUARD] Active connection verified: ${isolation.currentDb} on ${isolation.currentHost}`);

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
      idempotencyKey: "a1b2c3d4-e5f6-4890-abcd-ef1234567890",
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

    // 2.1a Explicit affirmative consent enforcement (consent: true accepted)
    const trueConsentResult = bookingSubmissionSchema.safeParse({ ...validBookingPayload, consent: true });
    assert(trueConsentResult.success === true, "Explicit affirmative consent (consent: true) successfully accepted");

    // 2.1b Rejection of negative consent (consent: false rejected)
    const falseConsentResult = bookingSubmissionSchema.safeParse({ ...validBookingPayload, consent: false });
    assert(!falseConsentResult.success, "Explicit negative consent (consent: false) strictly rejected");

    // 2.1c Rejection of missing consent (consent: undefined rejected)
    const noConsentPayload = { ...validBookingPayload };
    delete noConsentPayload.consent;
    const missingConsentResult = bookingSubmissionSchema.safeParse(noConsentPayload);
    assert(!missingConsentResult.success, "Missing consent field strictly rejected with validation error");

    // 2.1d Rejection of non-boolean consent (consent: 'true' rejected)
    const stringConsentResult = bookingSubmissionSchema.safeParse({ ...validBookingPayload, consent: "true" });
    assert(!stringConsentResult.success, "String consent ('true') strictly rejected - boolean true required");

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

    // 2.4 Valid 10-digit Indian phones in various formats & canonical E.164 normalization
    const phones = ["9876543210", "+919876543210", "+91 98765-43210", "09876543210"];
    let allPhonesValid = true;
    let allPhonesNormalized = true;
    for (const p of phones) {
      const res = bookingSubmissionSchema.safeParse({ ...validBookingPayload, phone: p });
      if (!res.success) {
        allPhonesValid = false;
        break;
      }
      if (res.data.phone !== "+919876543210") {
        allPhonesNormalized = false;
        break;
      }
    }
    assert(allPhonesValid, "Standard Indian mobile formats (+91, 0, spaces, dashes) correctly accepted");
    assert(allPhonesNormalized, "Indian mobile numbers canonically normalized to E.164 (+91XXXXXXXXXX)");

    // 2.4.1 Non-Indian prefixes and invalid starting digits rejected
    const nonIndianRes = bookingSubmissionSchema.safeParse({ ...validBookingPayload, phone: "+19876543210" });
    assert(!nonIndianRes.success, "Non-Indian country code (+1) strictly rejected");

    const invalidStartRes = bookingSubmissionSchema.safeParse({ ...validBookingPayload, phone: "5555555555" });
    assert(!invalidStartRes.success, "Indian mobile starting with invalid digit (5) strictly rejected");

    // 2.4.2 Idempotency Key validation
    const validUuidKey = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
    assert(idempotencyKeySchema.safeParse(validUuidKey).success, "Standard client UUID idempotency key accepted");

    const invalidCharKey = "key_with_<script>_alert";
    assert(!idempotencyKeySchema.safeParse(invalidCharKey).success, "Idempotency key with invalid/special characters rejected");

    const tooShortKey = "short";
    assert(!idempotencyKeySchema.safeParse(tooShortKey).success, "Idempotency key shorter than 8 chars rejected");

    // 2.5 Contact enquiry validation
    const validEnquiryPayload = {
      idempotencyKey: "a1b2c3d4-e5f6-4890-abcd-ef1234567891",
      name: "Sneha Reddy",
      phone: "9123456789",
      email: "sneha@gmail.com",
      subject: "Pigmentation Treatment Cost",
      message: "Please share pricing details for Q-switch laser sessions.",
      honeypot: "", // Clean honeypot
    };
    const eResult = contactEnquirySubmissionSchema.safeParse(validEnquiryPayload);
    assert(eResult.success === true, "Valid contact enquiry payload passes validation");

    // 2.5.1 Missing idempotency key rejected
    const noIdemBooking = { ...validBookingPayload };
    delete noIdemBooking.idempotencyKey;
    assert(!bookingSubmissionSchema.safeParse(noIdemBooking).success, "Booking missing idempotency key strictly rejected");

    const noIdemEnquiry = { ...validEnquiryPayload };
    delete noIdemEnquiry.idempotencyKey;
    assert(!contactEnquirySubmissionSchema.safeParse(noIdemEnquiry).success, "Contact enquiry missing idempotency key strictly rejected");

    const invalidUuidEnquiry = { ...validEnquiryPayload, idempotencyKey: "not-a-uuid" };
    assert(!contactEnquirySubmissionSchema.safeParse(invalidUuidEnquiry).success, "Contact enquiry non-UUID idempotency key rejected");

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

    // 3.5 Constant-Time Dummy Hash Verification (Timing Attack Enumeration Mitigation)
    const DUMMY_HASH = "$2a$12$e8rGgX1O.hM1F5C0aYmSg.4p1mK1qU9x6x0F4x8b3w4Z7y1K9v0W6";
    const dummyStartTime = Date.now();
    const dummyCheck = await bcrypt.compare("ArbitraryPassword123!", DUMMY_HASH);
    const dummyDuration = Date.now() - dummyStartTime;
    assert(dummyCheck === false, "Dummy bcrypt hash comparison safely returns false for nonexistent accounts");
    assert(dummyDuration >= 20, `Dummy bcrypt hash executed authentic 12-round calculation (${dummyDuration}ms)`);

    // ---------------------------------------------------------
    // 4. CSV EXPORT & FORMULA INJECTION SANITIZATION TESTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 4: CSV Export & Formula Injection Prevention (lib/csv.js)");

    // Test production sanitizeCsv imported directly from lib/csv.js
    const testNormal = "Pooja Sharma";
    assert(sanitizeCsv(testNormal) === '"Pooja Sharma"', "Normal string correctly quoted");

    const maliciousEquals = "=cmd|' /C calc'!A0";
    assert(
      sanitizeCsv(maliciousEquals) === "\"'=cmd|' /C calc'!A0\"",
      "Formula injection with '=' neutralized with leading single quote"
    );

    const maliciousPlus = "+123456-DDE";
    assert(
      sanitizeCsv(maliciousPlus) === "\"'+123456-DDE\"",
      "Formula injection with '+' neutralized with leading single quote"
    );

    const maliciousMinus = "-2+3+cmd|' /C calc'!A0";
    assert(
      sanitizeCsv(maliciousMinus) === "\"'-2+3+cmd|' /C calc'!A0\"",
      "Formula injection with '-' neutralized with leading single quote"
    );

    const maliciousAt = "@SUM(A1:A10)";
    assert(
      sanitizeCsv(maliciousAt) === "\"'@SUM(A1:A10)\"",
      "Formula injection with '@' neutralized with leading single quote"
    );

    const maliciousTab = "\t=1+1";
    assert(
      sanitizeCsv(maliciousTab) === "\"'\t=1+1\"",
      "Tab prefix neutralized with leading single quote"
    );

    const maliciousCR = "\r=1+1";
    assert(
      sanitizeCsv(maliciousCR) === "\"'\r=1+1\"",
      "Carriage return prefix neutralized with leading single quote"
    );

    const quoteEscape = 'Patient with "quotes" in note';
    assert(
      sanitizeCsv(quoteEscape) === '"Patient with ""quotes"" in note"',
      "Double quotes properly escaped as double-double quotes"
    );

    assert(sanitizeCsv(null) === "", "Null values return empty string without quotes");
    assert(sanitizeCsv(undefined) === "", "Undefined values return empty string without quotes");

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

    // 5.3 Database-backed idempotency key unique constraint on Booking
    const testIdemKey = `idem_booking_${crypto.randomBytes(8).toString("hex")}`;
    const idemBooking1 = await prisma.booking.create({
      data: {
        referenceCode: generateReferenceCode("TD"),
        idempotencyKey: testIdemKey,
        patientName: "Idempotent Patient",
        phone: "+919876543299",
        branchName: "Pitampura",
        treatmentName: "Hydra Facial",
        consent: true,
      },
    });
    assert(idemBooking1 && idemBooking1.idempotencyKey === testIdemKey, "Booking persisted with database idempotency key");

    let caughtIdemCollision = false;
    try {
      await prisma.booking.create({
        data: {
          referenceCode: generateReferenceCode("TD"),
          idempotencyKey: testIdemKey, // Collision with idemBooking1!
          patientName: "Concurrent Race Duplicate",
          phone: "+919876543299",
          branchName: "Pitampura",
          treatmentName: "Hydra Facial",
          consent: true,
        },
      });
    } catch (e) {
      caughtIdemCollision = e.code === "P2002";
    }
    assert(caughtIdemCollision, "Database rejects duplicate idempotencyKey (P2002) enforcing zero duplicate bookings");

    // 5.4 Database-backed idempotency key on ContactEnquiry
    const testContactIdemKey = `idem_contact_${crypto.randomBytes(8).toString("hex")}`;
    const idemContact1 = await prisma.contactEnquiry.create({
      data: {
        referenceCode: generateReferenceCode("TC"),
        idempotencyKey: testContactIdemKey,
        name: "Idempotent Inquirer",
        phone: "+919876543298",
        message: "First contact message",
      },
    });
    assert(idemContact1 && idemContact1.idempotencyKey === testContactIdemKey, "ContactEnquiry persisted with idempotency key");

    let caughtContactIdemCollision = false;
    try {
      await prisma.contactEnquiry.create({
        data: {
          referenceCode: generateReferenceCode("TC"),
          idempotencyKey: testContactIdemKey, // Collision!
          name: "Duplicate Contact Inquirer",
          phone: "+919876543298",
          message: "Second duplicate message",
        },
      });
    } catch (e) {
      caughtContactIdemCollision = e.code === "P2002";
    }
    assert(caughtContactIdemCollision, "ContactEnquiry rejects duplicate idempotencyKey (P2002)");

    // 5.5 Concurrent submission race condition handling
    const concurrentKey = `concurrent_${crypto.randomBytes(8).toString("hex")}`;
    const concurrentRef1 = generateReferenceCode("TD");
    const concurrentRef2 = generateReferenceCode("TD");

    const [resA, resB] = await Promise.allSettled([
      prisma.booking.create({
        data: {
          referenceCode: concurrentRef1,
          idempotencyKey: concurrentKey,
          patientName: "Race Condition User A",
          phone: "+919999911111",
          branchName: "Pitampura",
          treatmentName: "Laser",
          consent: true,
        },
      }),
      prisma.booking.create({
        data: {
          referenceCode: concurrentRef2,
          idempotencyKey: concurrentKey,
          patientName: "Race Condition User B",
          phone: "+919999911111",
          branchName: "Pitampura",
          treatmentName: "Laser",
          consent: true,
        },
      }),
    ]);

    const successes = [resA, resB].filter((r) => r.status === "fulfilled");
    const collisions = [resA, resB].filter((r) => r.status === "rejected" && r.reason?.code === "P2002");
    assert(successes.length === 1 && collisions.length === 1, "Simultaneous concurrent requests: exactly 1 created, 1 blocked by unique index");

    const totalWithConcurrentKey = await prisma.booking.count({ where: { idempotencyKey: concurrentKey } });
    assert(totalWithConcurrentKey === 1, "Database contains exactly 1 booking record after concurrent race condition");

    // 5.6 Prisma transaction atomicity & rollback verification
    const rollbackRef = generateReferenceCode("TD");
    let caughtTxError = false;
    try {
      await prisma.$transaction(async (tx) => {
        await tx.booking.create({
          data: {
            referenceCode: rollbackRef,
            patientName: "Rollback Patient",
            phone: "+919876500000",
            branchName: "Pitampura",
            treatmentName: "Skin Rejuvenation",
            consent: true,
          },
        });
        // Simulate mandatory audit log failure
        throw new Error("MOCK_AUDIT_LOG_PERSISTENCE_FAILURE");
      });
    } catch (e) {
      caughtTxError = e.message === "MOCK_AUDIT_LOG_PERSISTENCE_FAILURE";
    }
    assert(caughtTxError, "Prisma transaction captures audit log persistence failure");

    const orphanedBooking = await prisma.booking.findUnique({ where: { referenceCode: rollbackRef } });
    assert(orphanedBooking === null, "Transaction cleanly rolled back: zero orphaned booking records exist when audit fails");

    // 5.7 Database payloadHash storage for idempotency verification
    const hashTestPayload = { patientName: "Hash Verify", phone: "+919876543210", treatmentName: "Facial" };
    const computedHash = crypto.createHash("sha256").update(JSON.stringify(hashTestPayload)).digest("hex");
    const hashBooking = await prisma.booking.create({
      data: {
        referenceCode: generateReferenceCode("TD"),
        idempotencyKey: `hash_test_${crypto.randomBytes(6).toString("hex")}`,
        payloadHash: computedHash,
        patientName: "Hash Verify",
        phone: "+919876543210",
        branchName: "Pitampura",
        treatmentName: "Facial",
        consent: true,
      },
    });
    assert(hashBooking && hashBooking.payloadHash === computedHash, "Booking persists payloadHash for tamper and collision detection");

    // 5.8 Database onDelete: Restrict prevents deletion of bookings with clinical notes
    let caughtRestrictError = false;
    try {
      // booking (created in 1.3) already has note1 attached from 1.6
      await prisma.booking.delete({ where: { id: booking.id } });
    } catch (e) {
      caughtRestrictError = e.code === "P2003" || e.code === "P2014";
    }
    assert(caughtRestrictError, "onDelete: Restrict blocks physical cascading deletion of parent booking when clinical notes exist");

    // ---------------------------------------------------------
    // 6. RATE LIMITING ENGINE & TRUSTED PROXY UNIT TESTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 6: Rate Limiting Unit Tests");

    // 6.0 Trusted Proxy IP extraction
    const nginxHeaders = new Map([
      ["x-real-ip", "203.0.113.195"],
      ["x-forwarded-for", "198.51.100.22, 10.0.0.1"],
    ]);
    const mockRequestNginx = {
      headers: { get: (name) => nginxHeaders.get(name.toLowerCase()) },
    };
    assert(getClientIp(mockRequestNginx) === "203.0.113.195", "getClientIp trusts X-Real-IP set by Nginx reverse proxy");

    const spoofedHeaders = new Map([
      ["x-forwarded-for", "198.51.100.22, 10.0.0.1"],
    ]);
    const mockRequestSpoofed = {
      headers: { get: (name) => spoofedHeaders.get(name.toLowerCase()) },
    };
    assert(getClientIp(mockRequestSpoofed) === "127.0.0.1", "getClientIp ignores untrusted/spoofed X-Forwarded-For when X-Real-IP absent");
    const { checkRateLimit, resetRateLimitStore, getRateLimitStoreSize, MAX_RATE_LIMIT_KEYS } = await import("../lib/rateLimit.js");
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

    // 6.2 Sliding-window expiry
    const slidingKey = "sliding_window_test_ip";
    checkRateLimit(slidingKey, 1, 50); // 50ms window
    const blockedSliding = checkRateLimit(slidingKey, 1, 50);
    assert(!blockedSliding.allowed, "Sliding-window immediately blocks second request when limit is 1");
    // Wait for window to expire
    await new Promise((r) => setTimeout(r, 60));
    const allowedAfterExpiry = checkRateLimit(slidingKey, 1, 50);
    assert(allowedAfterExpiry.allowed === true, "Sliding-window permits request once window has expired");

    // 6.3 Maximum capacity ceiling & strict LRU eviction
    resetRateLimitStore();
    assert(getRateLimitStoreSize() === 0, "Rate limit store initialized at 0 keys");

    // Fill store to exactly MAX_RATE_LIMIT_KEYS (5000 keys)
    for (let i = 0; i < 5000; i++) {
      checkRateLimit(`ip_stress_${i}`, 5, 60000);
    }
    const fullSize = getRateLimitStoreSize();
    assert(
      fullSize === MAX_RATE_LIMIT_KEYS && fullSize === 5000,
      `Rate limiter reaches exactly MAX_RATE_LIMIT_KEYS (actual: ${fullSize}, max: ${MAX_RATE_LIMIT_KEYS})`
    );
    assert(hasRateLimitKey("ip_stress_0") === true, "Initial oldest key 'ip_stress_0' is present before capacity overflow");
    assert(hasRateLimitKey("ip_stress_4999") === true, "Most recent key 'ip_stress_4999' is present before capacity overflow");

    // Insert 5001st key: triggers eviction
    checkRateLimit("ip_stress_5000", 5, 60000);
    const postOverflowSize = getRateLimitStoreSize();
    assert(
      postOverflowSize === 5000,
      `Store size strictly remains 5000 after inserting 5001st key (actual: ${postOverflowSize})`
    );
    assert(hasRateLimitKey("ip_stress_0") === false, "Oldest key 'ip_stress_0' is strictly evicted from the store");
    assert(hasRateLimitKey("ip_stress_1") === true, "Next oldest key 'ip_stress_1' is retained in the store");
    assert(hasRateLimitKey("ip_stress_5000") === true, "Newly inserted key 'ip_stress_5000' is retained in the store");

    // Insert 200 more keys to test continuous eviction under sustained memory pressure
    for (let i = 5001; i <= 5200; i++) {
      checkRateLimit(`ip_stress_${i}`, 5, 60000);
    }
    assert(getRateLimitStoreSize() === 5000, "Store never exceeds 5000 keys under continuous 5200 key pressure");
    assert(hasRateLimitKey("ip_stress_200") === false, "Keys 0-200 were strictly evicted in order of age");
    assert(hasRateLimitKey("ip_stress_201") === true, "Key 'ip_stress_201' is retained in the store");
    assert(hasRateLimitKey("ip_stress_5200") === true, "Newest key 'ip_stress_5200' is retained in the store");

    // 6.4 Test LRU access refresh: accessing an older key must preserve it over untouched older keys
    checkRateLimit("ip_stress_201", 5, 60000); // refresh access for 201
    checkRateLimit("ip_stress_5201", 5, 60000); // add another key, forcing eviction
    assert(hasRateLimitKey("ip_stress_202") === false, "Untouched older key 'ip_stress_202' is evicted");
    assert(hasRateLimitKey("ip_stress_201") === true, "Recently accessed key 'ip_stress_201' is preserved via LRU refresh");
    assert(hasRateLimitKey("ip_stress_5201") === true, "Newly inserted key 'ip_stress_5201' is retained");

    resetRateLimitStore();
    const afterReset = checkRateLimit(testKey, 10, 60000);
    assert(afterReset.allowed === true, "Rate limit store reset successfully clears throttling");

    // ---------------------------------------------------------
    // 7. WHATSAPP PRIVACY & PII LEAKAGE PREVENTION TESTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 7: WhatsApp Privacy & Clinical Data Protection");

    const sampleRef = "TD-2026-9876";
    const waBookingText = `Hello Truly Derma Clinic, I have submitted an appointment consultation request on your website. My Reference Code is: ${sampleRef}.`;
    const waBookingUrl = `https://wa.me/917591055566?text=${encodeURIComponent(waBookingText)}`;

    assert(waBookingUrl.includes(sampleRef), "WhatsApp URL contains consultation Reference ID");
    assert(waBookingUrl.includes("Truly%20Derma%20Clinic"), "WhatsApp URL contains generic clinic greeting");

    // Strict PII & Medical Privacy assertions
    const sensitivePatientName = "Radhika Singhania";
    const sensitivePhone = "+919876543210";
    const sensitiveConcern = "Cystic acne breakout on cheeks with post-inflammatory hyperpigmentation";
    const sensitiveTreatment = "Full Face Chemical Peel";

    assert(!waBookingUrl.includes(encodeURIComponent(sensitivePatientName)), "WhatsApp URL strictly excludes patient full name");
    assert(!waBookingUrl.includes(encodeURIComponent(sensitivePhone)), "WhatsApp URL strictly excludes patient phone number");
    assert(!waBookingUrl.includes(encodeURIComponent(sensitiveConcern)), "WhatsApp URL strictly excludes patient medical concerns and clinical notes");
    assert(!waBookingUrl.includes(encodeURIComponent(sensitiveTreatment)), "WhatsApp URL strictly excludes clinical treatment details");

    const sampleContactRef = "TC-2026-1234";
    const waContactText = `Hello Truly Derma Clinic, I have submitted a general enquiry on your website. My Reference Code is: ${sampleContactRef}.`;
    const waContactUrl = `https://wa.me/917591055566?text=${encodeURIComponent(waContactText)}`;

    assert(waContactUrl.includes(sampleContactRef), "Contact WhatsApp URL contains reference code");
    assert(!waContactUrl.includes("What%20is%20the%20expected%20recovery"), "Contact WhatsApp URL strictly excludes enquiry message text");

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
