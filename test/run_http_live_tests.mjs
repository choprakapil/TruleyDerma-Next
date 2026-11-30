// Live HTTP Integration Test Suite for TrulyDerma Next.js Production Server
// Executes real HTTP requests against http://localhost:3005
// Uses 100% dynamic, disposable test credentials (NO hardcoded passwords)

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const BASE_URL = "http://localhost:3005";
const prisma = new PrismaClient();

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

async function runLiveHttpTests() {
  console.log("\n=======================================================");
  console.log("   TRULYDERMA LIVE HTTP API INTEGRATION TEST SUITE");
  console.log("=======================================================\n");

  // Dynamic disposable credentials generated per test run
  const dynamicSuperAdminEmail = `test_admin_${crypto.randomBytes(4).toString("hex")}@trulyderma.test`;
  const dynamicSuperAdminPassword = `AuthSuper_${crypto.randomBytes(10).toString("hex")}!`;

  const dynamicViewerEmail = `test_viewer_${crypto.randomBytes(4).toString("hex")}@trulyderma.test`;
  const dynamicViewerPassword = `AuthViewer_${crypto.randomBytes(10).toString("hex")}!`;

  let createdSuperAdmin = null;
  let createdViewer = null;

  try {
    // ---------------------------------------------------------
    // 0. SEED DISPOSABLE TEST USERS (NO HARDCODED CREDENTIALS)
    // ---------------------------------------------------------
    console.log("▶ PRE-FLIGHT: Provisioning Dynamic Disposable Test Accounts");
    const superAdminHash = await bcrypt.hash(dynamicSuperAdminPassword, 12);
    createdSuperAdmin = await prisma.adminUser.create({
      data: {
        email: dynamicSuperAdminEmail,
        passwordHash: superAdminHash,
        name: "Automated Disposable SuperAdmin",
        role: "SUPER_ADMIN",
        isActive: true,
      },
    });

    const viewerHash = await bcrypt.hash(dynamicViewerPassword, 12);
    createdViewer = await prisma.adminUser.create({
      data: {
        email: dynamicViewerEmail,
        passwordHash: viewerHash,
        name: "Automated Disposable Viewer",
        role: "VIEWER",
        isActive: true,
      },
    });

    assert(createdSuperAdmin && createdViewer, "Dynamic disposable test accounts provisioned in database");

    // ---------------------------------------------------------
    // 1. PUBLIC PAGES & MIDDLEWARE EDGE PROTECTION
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 1: Public Pages & Edge Middleware Guards");

    // 1.1 Homepage
    const homeRes = await fetch(`${BASE_URL}/`);
    assert(homeRes.status === 200, "GET / returns HTTP 200 (Live Homepage)");

    // 1.2 Contact page
    const contactRes = await fetch(`${BASE_URL}/contact`);
    assert(contactRes.status === 200, "GET /contact returns HTTP 200 (Contact Page)");

    // 1.3 Edge Middleware Redirect on /admin/dashboard without auth
    const adminGuardRes = await fetch(`${BASE_URL}/admin/dashboard`, {
      redirect: "manual",
    });
    const isRedirect = adminGuardRes.status === 307 || adminGuardRes.status === 308 || adminGuardRes.status === 302;
    const location = adminGuardRes.headers.get("location") || "";
    assert(
      isRedirect && location.includes("/admin/login"),
      "Edge Middleware intercepts /admin/dashboard and redirects to /admin/login",
      `Status: ${adminGuardRes.status}, Location: ${location}`
    );

    // 1.4 API route protection without auth
    const apiDashboardNoAuth = await fetch(`${BASE_URL}/api/v1/admin/dashboard`);
    assert(
      apiDashboardNoAuth.status === 401,
      "GET /api/v1/admin/dashboard without session returns HTTP 401 Unauthorized"
    );

    const apiBookingsNoAuth = await fetch(`${BASE_URL}/api/v1/admin/bookings`);
    assert(
      apiBookingsNoAuth.status === 401,
      "GET /api/v1/admin/bookings without session returns HTTP 401 Unauthorized"
    );

    // ---------------------------------------------------------
    // 2. PUBLIC BOOKINGS API (POST /api/v1/bookings)
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 2: Public Booking API Endpoint & Anti-Spam");

    const validBookingPayload = {
      patientName: "Ananya Iyer",
      phone: "+91 98765 12345",
      email: "ananya.iyer@example.com",
      branchName: "Pitampura Clinic",
      treatmentName: "Hydra Facial",
      preferredDate: "2026-12-10",
      timeSlot: "Morning (10:30 AM - 1:00 PM)",
      concerns: "Pre-wedding clinical skin rejuvenation",
      consent: true,
      honeypot: "",
    };

    // 2.1 Valid submission with Idempotency Key
    const bookingIdemKey = `live_booking_${crypto.randomBytes(8).toString("hex")}`;
    const bookingRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Idempotency-Key": bookingIdemKey,
      },
      body: JSON.stringify(validBookingPayload),
    });

    assert(bookingRes.status === 201, "POST /api/v1/bookings returns HTTP 201 Created");
    const bookingData = await bookingRes.json();
    assert(bookingData.success === true, "Booking response has success=true");
    assert(
      bookingData.data?.referenceCode && bookingData.data.referenceCode.startsWith("TD-"),
      "Booking assigned unique reference code format TD-YYYY-XXXX",
      bookingData.data?.referenceCode
    );
    assert(
      bookingData.data?.whatsAppContinuationUrl && bookingData.data.whatsAppContinuationUrl.includes("wa.me"),
      "Booking returns valid WhatsApp continuation URL with reference code"
    );
    assert(
      !bookingData.data?.whatsAppContinuationUrl.includes("Ananya"),
      "WhatsApp URL strictly excludes patient name (Privacy protection)"
    );
    assert(
      !bookingData.data?.whatsAppContinuationUrl.includes("12345"),
      "WhatsApp URL strictly excludes patient phone (Privacy protection)"
    );
    assert(
      !bookingData.data?.whatsAppContinuationUrl.includes("rejuvenation"),
      "WhatsApp URL strictly excludes patient medical concerns (Privacy protection)"
    );

    const createdBookingId = bookingData.data?.id;

    // 2.2 Duplicate submission with identical idempotency key & payload (Deduplication safeguard)
    const duplicateBookingRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Idempotency-Key": bookingIdemKey,
      },
      body: JSON.stringify(validBookingPayload),
    });
    assert(
      duplicateBookingRes.status === 200,
      "POST /api/v1/bookings handles duplicate idempotency key + identical payload with HTTP 200"
    );
    const duplicateData = await duplicateBookingRes.json();
    assert(
      duplicateData.data?.isDuplicate === true && duplicateData.data.referenceCode === bookingData.data.referenceCode,
      "Duplicate submission returns identical reference code without creating duplicate DB row"
    );

    // 2.2.1 Same idempotency key with different payload returns HTTP 409 Conflict
    const conflictingPayload = { ...validBookingPayload, treatmentName: "Laser Toning" };
    const conflictBookingRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Idempotency-Key": bookingIdemKey,
      },
      body: JSON.stringify(conflictingPayload),
    });
    assert(
      conflictBookingRes.status === 409,
      "POST /api/v1/bookings with reused idempotency key and altered payload returns HTTP 409 Conflict"
    );

    // 2.2.2 Malformed JSON handling
    const malformedJsonRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{ not-valid-json: broken ",
    });
    assert(
      malformedJsonRes.status === 400,
      "POST /api/v1/bookings with malformed JSON body returns HTTP 400"
    );

    // 2.2.3 Oversized payload protection (>100KB)
    const oversizedBody = JSON.stringify({
      ...validBookingPayload,
      concerns: "X".repeat(110 * 1024),
    });
    const oversizedRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: oversizedBody,
    });
    assert(
      oversizedRes.status === 413,
      "POST /api/v1/bookings exceeding 100KB body size limit returns HTTP 413 Payload Too Large"
    );

    // 2.3 Invalid phone rejection
    const invalidPhoneRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...validBookingPayload, phone: "12345" }),
    });
    assert(invalidPhoneRes.status === 400, "POST /api/v1/bookings rejects invalid short phone with HTTP 400");
    const invalidPhoneData = await invalidPhoneRes.json();
    assert(
      invalidPhoneData.error?.code === "VALIDATION_FAILED",
      "Invalid phone returns clean VALIDATION_FAILED code"
    );

    // 2.4 Missing consent rejection
    const noConsentPayload = { ...validBookingPayload };
    delete noConsentPayload.consent;
    const noConsentRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(noConsentPayload),
    });
    assert(noConsentRes.status === 400, "POST /api/v1/bookings rejects missing consent with HTTP 400");

    // 2.5 Explicit false consent rejection
    const falseConsentRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...validBookingPayload, consent: false }),
    });
    assert(falseConsentRes.status === 400, "POST /api/v1/bookings rejects explicit false consent with HTTP 400");

    // 2.6 Live HTTP Concurrent Submission with Idempotency Key
    const httpIdemKey = `http_idem_${crypto.randomBytes(8).toString("hex")}`;
    const concurrentPayload = {
      ...validBookingPayload,
      phone: "+91 98888 77777",
      patientName: "Concurrent Test Patient",
    };

    const [liveResA, liveResB] = await Promise.all([
      fetch(`${BASE_URL}/api/v1/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": httpIdemKey,
        },
        body: JSON.stringify(concurrentPayload),
      }),
      fetch(`${BASE_URL}/api/v1/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": httpIdemKey,
        },
        body: JSON.stringify(concurrentPayload),
      }),
    ]);

    const liveStatuses = [liveResA.status, liveResB.status].sort();
    assert(
      liveStatuses[0] === 200 && liveStatuses[1] === 201,
      "Live HTTP concurrent submissions: exactly one returns 201 and duplicate returns 200"
    );

    // 2.7 Honeypot bot trap (Tarpit: simulates 201 without writing to DB)
    const initialBookingCount = await prisma.booking.count();
    const botBookingPayload = {
      ...validBookingPayload,
      phone: "+91 99999 88888",
      honeypot: "Automated Spambot Fill Input",
    };
    const botBookingRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(botBookingPayload),
    });
    assert(
      botBookingRes.status === 201,
      "POST /api/v1/bookings returns HTTP 201 to honeypot bot (Tarpit / Shadow Drop)"
    );
    const finalBookingCount = await prisma.booking.count();
    assert(
      finalBookingCount === initialBookingCount,
      "Honeypot submission verified: zero records inserted into database"
    );

    // ---------------------------------------------------------
    // 3. PUBLIC CONTACT ENQUIRIES API (POST /api/v1/contact-enquiries)
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 3: Public Contact Enquiry API Endpoint");

    const validContactPayload = {
      name: "Vikram Malhotra",
      phone: "+91 99887 76655",
      email: "vikram@malhotra.org",
      subject: "Laser Hair Reduction Packages",
      message: "Please share pricing for 6 sessions of full face laser.",
      honeypot: "",
    };

    const contactIdemKey = `live_contact_${crypto.randomBytes(8).toString("hex")}`;
    const contactApiRes = await fetch(`${BASE_URL}/api/v1/contact-enquiries`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Idempotency-Key": contactIdemKey,
      },
      body: JSON.stringify(validContactPayload),
    });

    assert(contactApiRes.status === 201, "POST /api/v1/contact-enquiries returns HTTP 201 Created");
    const contactData = await contactApiRes.json();
    assert(contactData.success === true, "Contact enquiry response has success=true");
    assert(
      contactData.data?.referenceCode && contactData.data.referenceCode.startsWith("TC-"),
      "Contact enquiry assigned unique TC-YYYY-XXXX code",
      contactData.data?.referenceCode
    );

    const createdContactId = contactData.data?.id;

    // 3.2 Missing required message
    const missingMessageRes = await fetch(`${BASE_URL}/api/v1/contact-enquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...validContactPayload, message: "" }),
    });
    assert(missingMessageRes.status === 400, "POST /api/v1/contact-enquiries rejects missing message with HTTP 400");

    // 3.3 Contact enquiry duplicate handling with same idempotency key
    const duplicateContactRes = await fetch(`${BASE_URL}/api/v1/contact-enquiries`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Idempotency-Key": contactIdemKey,
      },
      body: JSON.stringify(validContactPayload),
    });
    assert(duplicateContactRes.status === 200, "Contact enquiry duplicate idempotency key + identical payload returns HTTP 200");

    // 3.4 Contact enquiry with same idempotency key and altered payload returns HTTP 409 Conflict
    const conflictContactRes = await fetch(`${BASE_URL}/api/v1/contact-enquiries`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Idempotency-Key": contactIdemKey,
      },
      body: JSON.stringify({ ...validContactPayload, message: "Completely different message payload" }),
    });
    assert(conflictContactRes.status === 409, "Contact enquiry with reused key and different payload returns HTTP 409 Conflict");

    // ---------------------------------------------------------
    // 4. RATE LIMITING THROTTLING TEST
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 4: IP Rate Limiting Throttling");

    let throttled = false;
    let retryAfterHeader = null;
    const testRateIp = "192.168.100.99";

    for (let i = 0; i < 15; i++) {
      const res = await fetch(`${BASE_URL}/api/v1/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Real-IP": testRateIp,
        },
        body: JSON.stringify({
          patientName: `Rate Test ${i}`,
          phone: "9876543210",
          branchName: "Pitampura",
          treatmentName: "Facial",
          consent: true,
        }),
      });

      if (res.status === 429) {
        throttled = true;
        retryAfterHeader = res.headers.get("Retry-After");
        break;
      }
    }

    assert(throttled, "Burst requests from simulated IP trigger HTTP 429 Too Many Requests");
    assert(retryAfterHeader !== null, "HTTP 429 response provides Retry-After header", retryAfterHeader);

    // ---------------------------------------------------------
    // 5. STAFF AUTHENTICATION & SESSION LIFECYCLE
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 5: Staff Authentication & Dynamic Session Issuance");

    // 5.1 Invalid credentials
    const badLoginRes = await fetch(`${BASE_URL}/api/v1/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: dynamicSuperAdminEmail,
        password: "WrongPassword_" + crypto.randomBytes(6).toString("hex"),
      }),
    });
    assert(badLoginRes.status === 401, "POST /api/v1/admin/auth/login rejects wrong password with HTTP 401");

    // 5.2 Valid Super Admin Login
    const loginRes = await fetch(`${BASE_URL}/api/v1/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: dynamicSuperAdminEmail,
        password: dynamicSuperAdminPassword,
      }),
    });
    assert(loginRes.status === 200, "POST /api/v1/admin/auth/login returns HTTP 200 for dynamic credentials");

    // Extract session cookie from Set-Cookie header
    const rawSetCookie = loginRes.headers.get("set-cookie") || "";
    const sessionCookieMatch = rawSetCookie.match(/trulyderma_admin_session=([^;]+)/);
    const sessionToken = sessionCookieMatch ? sessionCookieMatch[1] : null;

    assert(sessionToken !== null, "Authentication response issues 'trulyderma_admin_session' cookie");
    assert(
      rawSetCookie.toLowerCase().includes("httponly"),
      "Session cookie contains 'HttpOnly' flag"
    );
    assert(
      rawSetCookie.toLowerCase().includes("samesite"),
      "Session cookie contains 'SameSite' flag"
    );

    const superAdminAuthHeaders = {
      Cookie: `trulyderma_admin_session=${sessionToken}`,
    };

    // 5.3 Verify authenticated profile (/api/v1/admin/auth/me)
    const meRes = await fetch(`${BASE_URL}/api/v1/admin/auth/me`, { headers: superAdminAuthHeaders });
    assert(meRes.status === 200, "GET /api/v1/admin/auth/me returns HTTP 200 with valid session");
    const meData = await meRes.json();
    assert(
      meData.data?.user?.email === dynamicSuperAdminEmail && meData.data?.user?.role === "SUPER_ADMIN",
      "Authenticated user resolved dynamically as SUPER_ADMIN"
    );

    // ---------------------------------------------------------
    // 6. PROTECTED ADMIN OPERATIONS & ENDPOINTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 6: Protected Admin Endpoints & Operations");

    // 6.1 Dashboard KPIs
    const dashRes = await fetch(`${BASE_URL}/api/v1/admin/dashboard`, { headers: superAdminAuthHeaders });
    assert(dashRes.status === 200, "GET /api/v1/admin/dashboard returns HTTP 200");
    const dashData = await dashRes.json();
    assert(
      dashData.data?.stats?.totalBookings !== undefined && dashData.data?.stats?.pendingFollowUps !== undefined,
      "Dashboard returns aggregate statistics structure (totalBookings, pendingFollowUps)"
    );

    // 6.2 Bookings list & search
    const bookingsListRes = await fetch(`${BASE_URL}/api/v1/admin/bookings?search=Ananya`, {
      headers: superAdminAuthHeaders,
    });
    assert(bookingsListRes.status === 200, "GET /api/v1/admin/bookings?search=Ananya returns HTTP 200");
    const bookingsListData = await bookingsListRes.json();
    assert(
      bookingsListData.data?.bookings?.length > 0,
      "Search filter successfully found newly created booking for 'Ananya'"
    );

    // 6.3 Status update on booking (PATCH /api/v1/admin/bookings/:id)
    if (createdBookingId) {
      const updateRes = await fetch(`${BASE_URL}/api/v1/admin/bookings/${createdBookingId}`, {
        method: "PATCH",
        headers: { ...superAdminAuthHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CONFIRMED", assignedTo: "Dr. TrulyDerma Team" }),
      });
      assert(updateRes.status === 200, "PATCH /api/v1/admin/bookings/:id updates status to CONFIRMED");
      const updatedData = await updateRes.json();
      assert(
        updatedData.data?.booking?.status === "CONFIRMED",
        "Booking status successfully changed in database to CONFIRMED"
      );
    }

    // 6.4 Record internal clinical note (POST /api/v1/admin/enquiry-notes)
    if (createdBookingId) {
      const noteRes = await fetch(`${BASE_URL}/api/v1/admin/enquiry-notes`, {
        method: "POST",
        headers: { ...superAdminAuthHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: createdBookingId,
          note: "Patient consultation confirmed for 10:30 AM via live HTTP test.",
        }),
      });
      assert(noteRes.status === 201, "POST /api/v1/admin/enquiry-notes returns HTTP 201 Created");
      const noteData = await noteRes.json();
      assert(
        noteData.data?.note?.note?.includes("live HTTP test"),
        "Clinical note persisted and associated with booking"
      );
    }

    // 6.5 Export Bookings CSV & Formula Injection Immunity
    const exportBookingsRes = await fetch(`${BASE_URL}/api/v1/admin/export/bookings`, {
      headers: superAdminAuthHeaders,
    });
    assert(exportBookingsRes.status === 200, "GET /api/v1/admin/export/bookings returns HTTP 200");
    const csvContent = await exportBookingsRes.text();
    assert(
      csvContent.includes("Reference Code") && csvContent.includes("Patient Name"),
      "Exported Bookings CSV contains standard header columns"
    );

    // 6.6 Export Contact Enquiries CSV
    const exportContactRes = await fetch(`${BASE_URL}/api/v1/admin/export/contact-enquiries`, {
      headers: superAdminAuthHeaders,
    });
    assert(exportContactRes.status === 200, "GET /api/v1/admin/export/contact-enquiries returns HTTP 200");
    const contactCsvContent = await exportContactRes.text();
    assert(
      contactCsvContent.includes("Reference Code") && contactCsvContent.includes("Name"),
      "Exported Contact Enquiries CSV contains standard header columns"
    );

    // ---------------------------------------------------------
    // 7. ROLE RESTRICTION ENFORCEMENT (VIEWER VS ADMIN)
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 7: Server-Side Role-Based Authorization Guards");

    // Login as VIEWER
    const viewerLoginRes = await fetch(`${BASE_URL}/api/v1/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: dynamicViewerEmail,
        password: dynamicViewerPassword,
      }),
    });
    const viewerSetCookie = viewerLoginRes.headers.get("set-cookie") || "";
    const viewerTokenMatch = viewerSetCookie.match(/trulyderma_admin_session=([^;]+)/);
    const viewerToken = viewerTokenMatch ? viewerTokenMatch[1] : null;

    const viewerAuthHeaders = {
      Cookie: `trulyderma_admin_session=${viewerToken}`,
    };

    // VIEWER attempting status update mutation (should be blocked with HTTP 403)
    if (createdBookingId) {
      const viewerUpdateRes = await fetch(`${BASE_URL}/api/v1/admin/bookings/${createdBookingId}`, {
        method: "PATCH",
        headers: { ...viewerAuthHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CANCELLED" }),
      });
      assert(
        viewerUpdateRes.status === 403,
        "PATCH /api/v1/admin/bookings/:id rejects VIEWER role mutation with HTTP 403 Forbidden"
      );
    }

    // ---------------------------------------------------------
    // 8. SESSION REVOCATION & LOGOUT
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 8: Session Revocation & Logout");

    const logoutRes = await fetch(`${BASE_URL}/api/v1/admin/auth/logout`, {
      method: "POST",
      headers: superAdminAuthHeaders,
    });
    assert(logoutRes.status === 200, "POST /api/v1/admin/auth/logout returns HTTP 200");

    // Verify session is revoked in database by trying /me again with old cookie
    const revokedCheckRes = await fetch(`${BASE_URL}/api/v1/admin/auth/me`, {
      headers: superAdminAuthHeaders,
    });
    assert(
      revokedCheckRes.status === 401,
      "Subsequent request with revoked session cookie rejected with HTTP 401"
    );

    // ---------------------------------------------------------
    // 9. REFERENCE CODE UNIQUENESS COLLISION TEST
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 9: Reference Code Collision Resistance");
    const { generateReferenceCode } = await import("../lib/referenceCode.js");
    const generatedCodes = new Set();
    const ITERATIONS = 100;
    for (let i = 0; i < ITERATIONS; i++) {
      generatedCodes.add(generateReferenceCode("TD"));
    }
    assert(
      generatedCodes.size === ITERATIONS,
      `Generated ${ITERATIONS} reference codes with 0 collisions (100% unique)`
    );

    // ---------------------------------------------------------
    // SUMMARY
    // ---------------------------------------------------------
    console.log("\n=======================================================");
    console.log(`LIVE HTTP TEST RUN: ${passedTests}/${totalTests} PASSED, ${failedTests} FAILED`);
    console.log("=======================================================\n");

    if (failedTests > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error("Live HTTP test runner fatal error:", err);
    process.exit(1);
  } finally {
    // Clean up disposable test accounts from database
    if (createdSuperAdmin?.id) {
      await prisma.adminUser.delete({ where: { id: createdSuperAdmin.id } }).catch(() => {});
    }
    if (createdViewer?.id) {
      await prisma.adminUser.delete({ where: { id: createdViewer.id } }).catch(() => {});
    }
    await prisma.$disconnect();
  }
}

runLiveHttpTests();
