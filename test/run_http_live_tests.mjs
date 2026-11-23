// Live HTTP Integration Test Suite for TrulyDerma Next.js Production Server
// Executes real HTTP requests against http://localhost:3005

const BASE_URL = "http://localhost:3005";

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

  try {
    // ---------------------------------------------------------
    // 1. PUBLIC PAGES & MIDDLEWARE EDGE PROTECTION
    // ---------------------------------------------------------
    console.log("▶ SUITE 1: Public Pages & Edge Middleware Guards");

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
    console.log("\n▶ SUITE 2: Public Booking API Endpoint");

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

    const bookingRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

    const createdBookingId = bookingData.data?.id;

    // 2.2 Invalid phone rejection
    const invalidPhoneRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...validBookingPayload, phone: "12345" }),
    });
    assert(invalidPhoneRes.status === 400, "POST /api/v1/bookings rejects invalid short phone with HTTP 400");

    // 2.3 Bot honeypot rejection
    const botBookingRes = await fetch(`${BASE_URL}/api/v1/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...validBookingPayload, honeypot: "Automated Spambot 3000" }),
    });
    assert(botBookingRes.status === 400, "POST /api/v1/bookings catches and rejects filled honeypot with HTTP 400");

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

    const contactApiRes = await fetch(`${BASE_URL}/api/v1/contact-enquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

    // ---------------------------------------------------------
    // 4. AUTHENTICATION & SESSION COOKIE ISSUANCE
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 4: Staff Authentication & Session Issuance");

    // 4.1 Invalid credentials
    const badLoginRes = await fetch(`${BASE_URL}/api/v1/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@trulyderma.com", password: "IncorrectPassword123!" }),
    });
    assert(badLoginRes.status === 401, "POST /api/v1/admin/auth/login rejects wrong password with HTTP 401");

    // 4.2 Valid Super Admin Login
    const loginRes = await fetch(`${BASE_URL}/api/v1/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@trulyderma.com", password: "TrulyDerma@2026Admin!" }),
    });
    assert(loginRes.status === 200, "POST /api/v1/admin/auth/login returns HTTP 200 for valid credentials");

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

    const authHeaders = {
      Cookie: `trulyderma_admin_session=${sessionToken}`,
    };

    // 4.3 Verify authenticated profile (/api/v1/admin/auth/me)
    const meRes = await fetch(`${BASE_URL}/api/v1/admin/auth/me`, { headers: authHeaders });
    assert(meRes.status === 200, "GET /api/v1/admin/auth/me returns HTTP 200 with valid session");
    const meData = await meRes.json();
    assert(
      meData.data?.user?.email === "admin@trulyderma.com" && meData.data?.user?.role === "SUPER_ADMIN",
      "Authenticated user resolved as SUPER_ADMIN (admin@trulyderma.com)"
    );

    // ---------------------------------------------------------
    // 5. PROTECTED ADMIN OPERATIONS & ENDPOINTS
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 5: Protected Admin Endpoints & Operations");

    // 5.1 Dashboard KPIs
    const dashRes = await fetch(`${BASE_URL}/api/v1/admin/dashboard`, { headers: authHeaders });
    assert(dashRes.status === 200, "GET /api/v1/admin/dashboard returns HTTP 200");
    const dashData = await dashRes.json();
    assert(
      dashData.data?.stats?.totalBookings !== undefined && dashData.data?.stats?.pendingFollowUps !== undefined,
      "Dashboard returns aggregate statistics structure (totalBookings, pendingFollowUps)"
    );

    // 5.2 Bookings list & search
    const bookingsListRes = await fetch(`${BASE_URL}/api/v1/admin/bookings?search=Ananya`, {
      headers: authHeaders,
    });
    assert(bookingsListRes.status === 200, "GET /api/v1/admin/bookings?search=Ananya returns HTTP 200");
    const bookingsListData = await bookingsListRes.json();
    assert(
      bookingsListData.data?.bookings?.length > 0,
      "Search filter successfully found newly created booking for 'Ananya'"
    );

    // 5.3 Status update on booking (PATCH /api/v1/admin/bookings/:id)
    if (createdBookingId) {
      const updateRes = await fetch(`${BASE_URL}/api/v1/admin/bookings/${createdBookingId}`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CONFIRMED", assignedTo: "Dr. TrulyDerma Team" }),
      });
      assert(updateRes.status === 200, "PATCH /api/v1/admin/bookings/:id updates status to CONFIRMED");
      const updatedData = await updateRes.json();
      assert(
        updatedData.data?.booking?.status === "CONFIRMED",
        "Booking status successfully changed in database to CONFIRMED"
      );
    }

    // 5.4 Record internal clinical note (POST /api/v1/admin/enquiry-notes)
    if (createdBookingId) {
      const noteRes = await fetch(`${BASE_URL}/api/v1/admin/enquiry-notes`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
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

    // 5.5 Export Bookings CSV
    const exportBookingsRes = await fetch(`${BASE_URL}/api/v1/admin/export/bookings`, {
      headers: authHeaders,
    });
    assert(exportBookingsRes.status === 200, "GET /api/v1/admin/export/bookings returns HTTP 200");
    const csvContent = await exportBookingsRes.text();
    assert(
      csvContent.includes("Reference Code") && csvContent.includes("Patient Name"),
      "Exported Bookings CSV contains standard header columns"
    );

    // 5.6 Export Contact Enquiries CSV
    const exportContactRes = await fetch(`${BASE_URL}/api/v1/admin/export/contact-enquiries`, {
      headers: authHeaders,
    });
    assert(exportContactRes.status === 200, "GET /api/v1/admin/export/contact-enquiries returns HTTP 200");
    const contactCsvContent = await exportContactRes.text();
    assert(
      contactCsvContent.includes("Reference Code") && contactCsvContent.includes("Name"),
      "Exported Contact Enquiries CSV contains standard header columns"
    );

    // ---------------------------------------------------------
    // 6. LOGOUT & SESSION REVOCATION
    // ---------------------------------------------------------
    console.log("\n▶ SUITE 6: Session Revocation & Logout");

    const logoutRes = await fetch(`${BASE_URL}/api/v1/admin/auth/logout`, {
      method: "POST",
      headers: authHeaders,
    });
    assert(logoutRes.status === 200, "POST /api/v1/admin/auth/logout returns HTTP 200");

    // Verify session is revoked in database by trying /me again with old cookie
    const revokedCheckRes = await fetch(`${BASE_URL}/api/v1/admin/auth/me`, {
      headers: authHeaders,
    });
    assert(
      revokedCheckRes.status === 401,
      "Subsequent request with revoked session cookie rejected with HTTP 401"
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
  }
}

runLiveHttpTests();
