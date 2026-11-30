/**
 * TrulyDerma Phase 1 — Route-Level API Idempotency, Authentication & CSV Export Integration Test Suite
 *
 * Directly executes actual Next.js route handlers with Request objects against an isolated
 * local test database verified by the strengthened testDbGuard.
 */

import { validateTestDatabaseUrl, verifyDatabaseIsolation } from "./lib/testDbGuard.js";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";

// 1. Enforce Fail-Closed Test Database Safety Guard
const testDbInfo = validateTestDatabaseUrl(process.env.TEST_DATABASE_URL);
console.log(`[TEST DB GUARD] Pre-flight validation passed for test database: ${testDbInfo.sanitizedUrl}`);

// Ensure process.env.DATABASE_URL points to the test database for imported route handlers
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { prisma } = await import("../lib/prisma.js");
const { POST: bookingRoute } = await import("../app/api/v1/bookings/route.js");
const { POST: contactRoute } = await import("../app/api/v1/contact-enquiries/route.js");
const { POST: loginRoute } = await import("../app/api/v1/admin/auth/login/route.js");
const { POST: logoutRoute } = await import("../app/api/v1/admin/auth/logout/route.js");
const { GET: exportBookingsRoute } = await import("../app/api/v1/admin/export/bookings/route.js");
const { GET: exportContactRoute } = await import("../app/api/v1/admin/export/contact-enquiries/route.js");
const { getSessionUser, requireAuth, hashToken, createSession } = await import("../lib/auth.js");
const { resetRateLimitStore } = await import("../lib/rateLimit.js");
const { cookies, getCookieDetails, resetCookies } = await import("./lib/mockHeaders.js");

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

function createJsonRequest(url, body, headers = {}) {
  const reqHeaders = new Headers({
    "content-type": "application/json",
    "x-real-ip": "127.0.0.1",
    ...headers,
  });

  return new Request(url, {
    method: "POST",
    headers: reqHeaders,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function runIntegrationTests() {
  console.log("\n=======================================================");
  console.log("   TRULYDERMA ROUTE-LEVEL INTEGRATION & AUDIT TEST SUITE");
  console.log("=======================================================\n");

  try {
    // 0. Verify live database isolation before ANY destructive action
    const isolation = await verifyDatabaseIsolation(prisma, testDbInfo.dbName);
    console.log(`[TEST DB GUARD] Active connection verified: ${isolation.currentDb} on ${isolation.currentHost}`);
    console.log(`[TEST DB GUARD] Engine version: ${isolation.serverVersion} (${isolation.versionComment})\n`);

    // Reset rate limiter & clean test database tables
    resetRateLimitStore();
    resetCookies();
    await prisma.auditLog.deleteMany({});
    await prisma.enquiryNote.deleteMany({});
    await prisma.adminSession.deleteMany({});
    await prisma.booking.deleteMany({});
    await prisma.contactEnquiry.deleteMany({});
    await prisma.adminUser.deleteMany({});

    // ---------------------------------------------------------
    // 1. BOOKING API IDEMPOTENCY ROUTE TESTS
    // ---------------------------------------------------------
    console.log("▶ SUITE 1: Booking API Route Idempotency & Validation (/api/v1/bookings)");

    const clientUuid1 = crypto.randomUUID();
    const bookingPayload1 = {
      idempotencyKey: clientUuid1,
      patientName: "Meera Sen",
      phone: "+91 98765 11111",
      email: "meera.sen@example.com",
      branchName: "Gurugram",
      treatmentName: "Hydra Facial",
      preferredDate: "2026-11-28",
      timeSlot: "10:00 AM",
      concerns: "Hydration treatment",
      consent: true,
      honeypot: "",
    };

    // 1.1 Initial Submission -> HTTP 201 Created
    const req1 = createJsonRequest("http://localhost:3000/api/v1/bookings", bookingPayload1, {
      "x-idempotency-key": clientUuid1,
    });
    const res1 = await bookingRoute(req1);
    const body1 = await res1.json();

    assert(res1.status === 201, "Initial booking request returns HTTP 201 Created");
    assert(body1.success === true && body1.data?.referenceCode?.startsWith("TD-"), "Returns valid referenceCode format starting with TD-");
    assert(body1.data?.status === "NEW", "Initial booking status is NEW");
    const allocatedRefCode = body1.data.referenceCode;

    // 1.2 Identical Payload with Same UUID -> HTTP 200 OK (Duplicate Response)
    const req2 = createJsonRequest("http://localhost:3000/api/v1/bookings", bookingPayload1, {
      "x-idempotency-key": clientUuid1,
    });
    const res2 = await bookingRoute(req2);
    const body2 = await res2.json();

    assert(res2.status === 200, "Identical submission with same UUID returns HTTP 200 OK");
    assert(body2.success === true && body2.data?.isDuplicate === true, "Response payload explicitly marks isDuplicate: true");
    assert(body2.data?.referenceCode === allocatedRefCode, "Returns identical referenceCode without creating a new record");

    // Verify DB count
    const bookingCountAfterDuplicate = await prisma.booking.count({ where: { idempotencyKey: clientUuid1 } });
    assert(bookingCountAfterDuplicate === 1, "Database contains exactly 1 booking record after duplicate request");

    // 1.3 Conflicting Payload with Same UUID -> HTTP 409 Conflict
    const conflictingPayload = {
      ...bookingPayload1,
      patientName: "Completely Different Patient Name", // changed field!
    };
    const req3 = createJsonRequest("http://localhost:3000/api/v1/bookings", conflictingPayload, {
      "x-idempotency-key": clientUuid1,
    });
    const res3 = await bookingRoute(req3);
    const body3 = await res3.json();

    assert(res3.status === 409, "Conflicting payload with reused UUID returns HTTP 409 Conflict");
    assert(
      body3.error?.code === "IDEMPOTENCY_KEY_REUSE_WITH_DIFFERENT_PAYLOAD",
      "Returns documented error code IDEMPOTENCY_KEY_REUSE_WITH_DIFFERENT_PAYLOAD"
    );

    // 1.4 Header / Body Key Mismatch -> HTTP 400 Bad Request
    const mismatchedHeaderKey = crypto.randomUUID();
    const req4 = createJsonRequest("http://localhost:3000/api/v1/bookings", {
      ...bookingPayload1,
      idempotencyKey: crypto.randomUUID(), // differs from header!
    }, {
      "x-idempotency-key": mismatchedHeaderKey,
    });
    const res4 = await bookingRoute(req4);
    const body4 = await res4.json();

    assert(res4.status === 400, "Header and body idempotency key mismatch returns HTTP 400 Bad Request");
    assert(body4.error?.code === "INVALID_IDEMPOTENCY_KEY", "Returns error code INVALID_IDEMPOTENCY_KEY");

    // 1.5 Invalid UUID format -> HTTP 400 Bad Request
    const req5 = createJsonRequest("http://localhost:3000/api/v1/bookings", {
      ...bookingPayload1,
      idempotencyKey: "not-a-valid-uuid-1234",
    });
    const res5 = await bookingRoute(req5);
    const body5 = await res5.json();

    assert(res5.status === 400, "Invalid non-UUID idempotency key returns HTTP 400 Bad Request");
    assert(body5.error?.code === "VALIDATION_FAILED", "Returns VALIDATION_FAILED on non-UUID key");

    // 1.6 Missing UUID field -> HTTP 400 Bad Request
    const missingUuidPayload = { ...bookingPayload1 };
    delete missingUuidPayload.idempotencyKey;
    const req6 = createJsonRequest("http://localhost:3000/api/v1/bookings", missingUuidPayload);
    const res6 = await bookingRoute(req6);
    const body6 = await res6.json();

    assert(res6.status === 400, "Missing idempotency key returns HTTP 400 Bad Request");
    assert(body6.error?.code === "VALIDATION_FAILED", "Returns VALIDATION_FAILED when key is absent");

    // 1.7 Bot Honeypot Handling & Response Sanitization
    resetRateLimitStore();
    const botUuid = crypto.randomUUID();
    const botPayload = {
      ...bookingPayload1,
      idempotencyKey: botUuid,
      honeypot: "spam_bot_automated_submission",
    };
    const req7 = createJsonRequest("http://localhost:3000/api/v1/bookings", botPayload);
    const res7 = await bookingRoute(req7);
    const body7 = await res7.json();

    assert(res7.status === 201, "Bot honeypot request returns simulated HTTP 201 Created");
    assert(body7.data?.referenceCode?.startsWith("TD-"), "Returns simulated reference code");
    assert(body7.data?.patientName === undefined, "Honeypot response strictly omits patientName (PII protection)");
    const botDbRecord = await prisma.booking.findUnique({ where: { idempotencyKey: botUuid } });
    assert(botDbRecord === null, "Bot submission was NOT persisted to the database (shadow tarpit)");

    // 1.8 Concurrent Identical Submissions Race Condition
    resetRateLimitStore();
    const concurrentUuid = crypto.randomUUID();
    const concurrentPayload = {
      ...bookingPayload1,
      idempotencyKey: concurrentUuid,
      patientName: "Concurrent Test Patient",
    };

    const [cResA, cResB] = await Promise.all([
      bookingRoute(createJsonRequest("http://localhost:3000/api/v1/bookings", concurrentPayload, { "x-idempotency-key": concurrentUuid })),
      bookingRoute(createJsonRequest("http://localhost:3000/api/v1/bookings", concurrentPayload, { "x-idempotency-key": concurrentUuid })),
    ]);

    const statuses = [cResA.status, cResB.status].sort();
    assert(
      (statuses[0] === 200 && statuses[1] === 201) || (statuses[0] === 200 && statuses[1] === 200),
      `Concurrent requests handled cleanly: statuses [${cResA.status}, ${cResB.status}]`
    );
    const concurrentCount = await prisma.booking.count({ where: { idempotencyKey: concurrentUuid } });
    assert(concurrentCount === 1, "Exactly 1 booking record persisted after concurrent submission race");

    // ---------------------------------------------------------
    // 2. CONTACT ENQUIRY API IDEMPOTENCY ROUTE TESTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 2: Contact Enquiry API Route Idempotency (/api/v1/contact-enquiries)");
    resetRateLimitStore();

    const contactUuid1 = crypto.randomUUID();
    const contactPayload1 = {
      idempotencyKey: contactUuid1,
      name: "Vikram Malhotra",
      phone: "+91 98123 45678",
      email: "vikram@example.com",
      subject: "Laser Treatment Inquiry",
      message: "Please share pricing for laser hair reduction packages.",
      honeypot: "",
    };

    // 2.1 Initial Contact Submission -> HTTP 201
    const cReq1 = createJsonRequest("http://localhost:3000/api/v1/contact-enquiries", contactPayload1, {
      "x-idempotency-key": contactUuid1,
    });
    const cRes1 = await contactRoute(cReq1);
    const cData1 = await cRes1.json();

    assert(cRes1.status === 201, "Initial contact enquiry returns HTTP 201 Created");
    assert(cData1.data?.referenceCode?.startsWith("TC-"), "Returns reference code starting with TC-");

    // 2.2 Identical Contact Submission -> HTTP 200 Duplicate
    const cReq2 = createJsonRequest("http://localhost:3000/api/v1/contact-enquiries", contactPayload1, {
      "x-idempotency-key": contactUuid1,
    });
    const cRes2 = await contactRoute(cReq2);
    const cData2 = await cRes2.json();

    assert(cRes2.status === 200, "Identical contact enquiry returns HTTP 200 OK");
    assert(cData2.data?.isDuplicate === true, "Contact response explicitly marks isDuplicate: true");
    assert(cData2.data?.referenceCode === cData1.data.referenceCode, "Returns identical referenceCode");

    // 2.3 Conflicting Contact Submission -> HTTP 409
    const cReq3 = createJsonRequest("http://localhost:3000/api/v1/contact-enquiries", {
      ...contactPayload1,
      name: "Different Name",
    }, {
      "x-idempotency-key": contactUuid1,
    });
    const cRes3 = await contactRoute(cReq3);
    const cData3 = await cRes3.json();

    assert(cRes3.status === 409, "Conflicting contact payload returns HTTP 409 Conflict");
    assert(cData3.error?.code === "IDEMPOTENCY_KEY_REUSE_WITH_DIFFERENT_PAYLOAD", "Returns correct conflict code");

    // 2.4 Header / Body Mismatch on Contact Enquiry -> HTTP 400
    const cReq4 = createJsonRequest("http://localhost:3000/api/v1/contact-enquiries", {
      ...contactPayload1,
      idempotencyKey: crypto.randomUUID(),
    }, {
      "x-idempotency-key": crypto.randomUUID(),
    });
    const cRes4 = await contactRoute(cReq4);
    assert(cRes4.status === 400, "Header/body mismatch on contact enquiry returns HTTP 400 Bad Request");

    // 2.5 Contact Honeypot -> HTTP 201 Simulated Drop
    resetRateLimitStore();
    const contactBotUuid = crypto.randomUUID();
    const cReq5 = createJsonRequest("http://localhost:3000/api/v1/contact-enquiries", {
      ...contactPayload1,
      idempotencyKey: contactBotUuid,
      honeypot: "automated_spam_bot",
    });
    const cRes5 = await contactRoute(cReq5);
    const cData5 = await cRes5.json();
    assert(cRes5.status === 201, "Contact honeypot request returns simulated HTTP 201");
    assert(cData5.data?.name === undefined, "Contact honeypot response strictly omits name (PII protection)");
    const botContactDb = await prisma.contactEnquiry.findUnique({ where: { idempotencyKey: contactBotUuid } });
    assert(botContactDb === null, "Contact bot enquiry was NOT saved to database");

    // ---------------------------------------------------------
    // 3. AUTHENTICATION & SESSION LIFECYCLE ROUTE TESTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 3: Authentication Lifecycle & Timing Protection (/api/v1/admin/auth/login, logout)");
    resetRateLimitStore();
    resetCookies();

    // Provision an active admin user
    const realPassword = "SecureRealPassword123!";
    const passwordHash = await bcrypt.hash(realPassword, 12);
    const activeAdmin = await prisma.adminUser.create({
      data: {
        email: "active_superadmin@trulyderma.test",
        passwordHash,
        name: "Active Super Admin",
        role: "SUPER_ADMIN",
        isActive: true,
      },
    });

    // Provision an inactive admin user
    const inactiveAdmin = await prisma.adminUser.create({
      data: {
        email: "inactive_admin@trulyderma.test",
        passwordHash,
        name: "Inactive Admin Account",
        role: "RECEPTION_STAFF",
        isActive: false,
      },
    });

    // 3.1 Nonexistent User Login: measures timing & response
    const nonExistentEmail = "nonexistent_user_999@trulyderma.test";
    const startNonExistent = Date.now();
    const lReq1 = createJsonRequest("http://localhost:3000/api/v1/admin/auth/login", {
      email: nonExistentEmail,
      password: "SomeArbitraryPassword123!",
    });
    const lRes1 = await loginRoute(lReq1);
    const durationNonExistent = Date.now() - startNonExistent;
    const lBody1 = await lRes1.json();

    assert(lRes1.status === 401, "Non-existent user login returns HTTP 401 Unauthorized");
    assert(lBody1.error?.code === "INVALID_CREDENTIALS", "Non-existent user error code is generic INVALID_CREDENTIALS");
    assert(lBody1.error?.message === "Invalid email or password.", "Error message is generic 'Invalid email or password.'");
    assert(
      durationNonExistent >= 50,
      `Non-existent user executed genuine dummy bcrypt comparison (${durationNonExistent}ms)`
    );

    // 3.2 Inactive User Login: must not leak account existence or inactive state
    resetRateLimitStore();
    const lReq2 = createJsonRequest("http://localhost:3000/api/v1/admin/auth/login", {
      email: inactiveAdmin.email,
      password: realPassword,
    });
    const lRes2 = await loginRoute(lReq2);
    const lBody2 = await lRes2.json();

    assert(lRes2.status === 401, "Inactive user login returns HTTP 401 Unauthorized");
    assert(lBody2.error?.code === "INVALID_CREDENTIALS", "Inactive user error code is generic INVALID_CREDENTIALS");
    assert(lBody2.error?.message === "Invalid email or password.", "Inactive user error message matches non-existent user exactly");

    // 3.3 Active User with Incorrect Password
    resetRateLimitStore();
    const lReq3 = createJsonRequest("http://localhost:3000/api/v1/admin/auth/login", {
      email: activeAdmin.email,
      password: "WrongPassword123!",
    });
    const lRes3 = await loginRoute(lReq3);
    const lBody3 = await lRes3.json();

    assert(lRes3.status === 401, "Active user with wrong password returns HTTP 401 Unauthorized");
    assert(lBody3.error?.code === "INVALID_CREDENTIALS", "Wrong password returns generic INVALID_CREDENTIALS");
    assert(lBody3.error?.message === "Invalid email or password.", "Wrong password error message is indistinguishable");

    // 3.4 Invalid Credentials Format (bad email, short password, malformed JSON)
    resetRateLimitStore();
    const badEmailReq = createJsonRequest("http://localhost:3000/api/v1/admin/auth/login", {
      email: "not-an-email",
      password: realPassword,
    });
    const badEmailRes = await loginRoute(badEmailReq);
    assert(badEmailRes.status === 400, "Invalid email format returns HTTP 400 Validation Failed");

    const shortPassReq = createJsonRequest("http://localhost:3000/api/v1/admin/auth/login", {
      email: activeAdmin.email,
      password: "123", // too short!
    });
    const shortPassRes = await loginRoute(shortPassReq);
    assert(shortPassRes.status === 400, "Short password (<6 chars) returns HTTP 400 Validation Failed");

    // 3.5 Active User with Correct Password & Session Creation
    resetRateLimitStore();
    resetCookies();
    const lReq4 = createJsonRequest("http://localhost:3000/api/v1/admin/auth/login", {
      email: activeAdmin.email,
      password: realPassword,
    });
    const lRes4 = await loginRoute(lReq4);
    const lBody4 = await lRes4.json();

    assert(lRes4.status === 200, "Active user with correct password returns HTTP 200 OK");
    assert(lBody4.success === true, "Login response body has success: true");
    assert(lBody4.data?.user?.email === activeAdmin.email, "Response contains authentic user data");
    assert(lBody4.data?.user?.role === "SUPER_ADMIN", "User role returned correctly");

    // 3.6 Session Cookie Security Attributes
    const sessionCookie = getCookieDetails("trulyderma_admin_session");
    assert(sessionCookie !== undefined, "Session cookie trulyderma_admin_session is issued");
    assert(sessionCookie?.options?.httpOnly === true, "Session cookie enforces httpOnly: true (XSS protection)");
    assert(sessionCookie?.options?.sameSite === "strict", "Session cookie enforces sameSite: strict (CSRF protection)");
    assert(sessionCookie?.options?.path === "/", "Session cookie path is root '/'");
    assert(sessionCookie?.options?.expires instanceof Date, "Session cookie has explicit expiration Date");

    // Verify session persistence in database
    const rawToken = sessionCookie.value;
    const tokenHash = hashToken(rawToken);
    const dbSession = await prisma.adminSession.findUnique({ where: { tokenHash } });
    assert(dbSession !== null && dbSession.userId === activeAdmin.id, "Session record created in database linked to user");

    // 3.7 Session Verification via getSessionUser & requireAuth
    const authedUser = await getSessionUser();
    assert(authedUser !== null && authedUser.id === activeAdmin.id, "getSessionUser resolves active authenticated user");

    const requiredUser = await requireAuth(["SUPER_ADMIN"]);
    assert(requiredUser.role === "SUPER_ADMIN", "requireAuth passes for permitted role SUPER_ADMIN");

    let caughtForbidden = false;
    try {
      await requireAuth(["VIEWER"]); // activeAdmin is SUPER_ADMIN, role mismatch test
    } catch (e) {
      caughtForbidden = e.message === "FORBIDDEN";
    }
    assert(caughtForbidden, "requireAuth throws FORBIDDEN when user role is not permitted");

    // 3.8 Logout and Session Revocation
    const logoutRes = await logoutRoute();
    const logoutBody = await logoutRes.json();
    assert(logoutRes.status === 200, "Logout endpoint returns HTTP 200 OK");
    assert(logoutBody.success === true, "Logout response reports success: true");

    // Verify session was revoked in database
    const dbSessionAfterLogout = await prisma.adminSession.findUnique({ where: { tokenHash } });
    assert(dbSessionAfterLogout === null, "Session record was cleanly deleted from database upon logout");

    // Verify cookie was deleted
    const cookieAfterLogout = getCookieDetails("trulyderma_admin_session");
    assert(cookieAfterLogout === undefined, "Session cookie was deleted upon logout");

    // 3.9 Expired Session Rejection
    const expiredRawToken = crypto.randomBytes(32).toString("hex");
    const expiredHash = hashToken(expiredRawToken);
    const pastDate = new Date(Date.now() - 3600000); // 1 hour ago
    await prisma.adminSession.create({
      data: {
        userId: activeAdmin.id,
        tokenHash: expiredHash,
        expiresAt: pastDate,
      },
    });

    // Set cookie to expired session token
    cookies().set("trulyderma_admin_session", expiredRawToken);
    const expiredUser = await getSessionUser();
    assert(expiredUser === null, "getSessionUser rejects expired session and returns null");

    // Verify expired session was purged from database
    const dbSessionAfterExpiry = await prisma.adminSession.findUnique({ where: { tokenHash: expiredHash } });
    assert(dbSessionAfterExpiry === null, "Expired session was automatically purged from database");

    // ---------------------------------------------------------
    // 4. REAL CSV EXPORT ENDPOINT & FORMULA INJECTION TESTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 4: Real Admin CSV Export Endpoints & Formula Neutralization");
    resetRateLimitStore();
    resetCookies();

    // Authenticate as activeAdmin for CSV exports
    await createSession(activeAdmin.id);

    // Seed a Booking with formula injection strings in every user-controlled field
    const injectionBookingRef = "TD-INJ-0001";
    await prisma.booking.create({
      data: {
        referenceCode: injectionBookingRef,
        patientName: "=cmd|' /C calc'!A0",
        phone: "+919876543210",
        email: "-2+3@malicious.com",
        branchName: "@ADMIN_SHELL",
        treatmentName: "\tHYDRA_FACIAL_TAB",
        preferredDate: "\r2026-12-01",
        timeSlot: "=1+1",
        concerns: "+DDE('calc')",
        consent: true,
        status: "NEW",
        source: "WEBSITE",
      },
    });

    // Execute real GET /api/v1/admin/export/bookings endpoint
    const exportBookingsRes = await exportBookingsRoute();
    assert(exportBookingsRes.status === 200, "Real GET /api/v1/admin/export/bookings returns HTTP 200 OK");
    assert(
      exportBookingsRes.headers.get("content-type")?.includes("text/csv"),
      "Response Content-Type header is text/csv"
    );
    assert(
      exportBookingsRes.headers.get("content-disposition")?.includes("attachment"),
      "Response Content-Disposition header specifies attachment"
    );

    const bookingsCsvText = await exportBookingsRes.text();
    const bookingLines = bookingsCsvText.split("\r\n");
    const injectionBookingRow = bookingLines.find((line) => line.includes(injectionBookingRef));

    assert(injectionBookingRow !== undefined, "Exported CSV contains the injected booking record");
    assert(
      injectionBookingRow.includes("\"'=cmd|' /C calc'!A0\""),
      "Patient name formula with '=' is neutralized with leading apostrophe and quoted"
    );
    assert(
      injectionBookingRow.includes("\"'-2+3@malicious.com\""),
      "Email starting with '-' is neutralized with leading apostrophe and quoted"
    );
    assert(
      injectionBookingRow.includes("\"'@ADMIN_SHELL\""),
      "Branch starting with '@' is neutralized with leading apostrophe and quoted"
    );
    assert(
      injectionBookingRow.includes("\"'\tHYDRA_FACIAL_TAB\""),
      "Treatment starting with tab is neutralized with leading apostrophe and quoted"
    );
    assert(
      injectionBookingRow.includes("\"'\r2026-12-01\""),
      "Date starting with carriage return is neutralized with leading apostrophe and quoted"
    );
    assert(
      injectionBookingRow.includes("\"'=1+1\""),
      "Time slot starting with '=' is neutralized with leading apostrophe and quoted"
    );
    assert(
      injectionBookingRow.includes("\"'+DDE('calc')\""),
      "Concerns formula starting with '+' is neutralized with leading apostrophe and quoted"
    );

    // Seed a Contact Enquiry with formula injection strings in user-controlled fields
    const injectionContactRef = "TC-INJ-0001";
    await prisma.contactEnquiry.create({
      data: {
        referenceCode: injectionContactRef,
        name: "=1+1",
        phone: "+919812345678",
        email: "-user@malicious.com",
        subject: "+2+2",
        message: "@HYPERLINK('http://attacker.com')",
        status: "NEW",
        source: "CONTACT_PAGE",
      },
    });

    // Execute real GET /api/v1/admin/export/contact-enquiries endpoint
    const exportContactRes = await exportContactRoute();
    assert(exportContactRes.status === 200, "Real GET /api/v1/admin/export/contact-enquiries returns HTTP 200 OK");
    assert(
      exportContactRes.headers.get("content-type")?.includes("text/csv"),
      "Contact export Content-Type header is text/csv"
    );

    const contactCsvText = await exportContactRes.text();
    const contactLines = contactCsvText.split("\r\n");
    const injectionContactRow = contactLines.find((line) => line.includes(injectionContactRef));

    assert(injectionContactRow !== undefined, "Exported CSV contains the injected contact enquiry record");
    assert(
      injectionContactRow.includes("\"'=1+1\""),
      "Contact name with '=' is neutralized with leading apostrophe and quoted"
    );
    assert(
      injectionContactRow.includes("\"'-user@malicious.com\""),
      "Contact email with '-' is neutralized with leading apostrophe and quoted"
    );
    assert(
      injectionContactRow.includes("\"'+2+2\""),
      "Contact subject with '+' is neutralized with leading apostrophe and quoted"
    );
    assert(
      injectionContactRow.includes("\"'@HYPERLINK('http://attacker.com')\""),
      "Contact message with '@' is neutralized with leading apostrophe and quoted"
    );

    console.log("\n=======================================================");
    console.log(`ROUTE INTEGRATION TESTS COMPLETE: ${passedTests}/${totalTests} PASSED, ${failedTests} FAILED`);
    console.log("=======================================================\n");

    if (failedTests > 0) process.exit(1);
  } catch (err) {
    console.error("FATAL ERROR IN ROUTE INTEGRATION TESTS:", err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runIntegrationTests();
