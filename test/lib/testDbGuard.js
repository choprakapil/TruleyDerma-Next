import { URL } from "node:url";

/**
 * Fail-Closed Test Database Safety Guard for TrulyDerma
 *
 * Enforces strict isolation rules before ANY test database connection or
 * destructive operation (deleteMany, drop, truncate, migrate) is allowed to run.
 */

// Permitted local test database hostnames (Allowlist-only)
const LOCAL_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "[::1]",
]);

// Prohibited production hosts and patterns
const PROHIBITED_HOSTS = [
  "189.72.155.113",
  "trulyderma.com",
  "www.trulyderma.com",
  "admin.trulyderma.com",
  "api.trulyderma.com",
  "truleyderma-kvm1",
];

// Prohibited keywords in database names or hostnames
const PROHIBITED_KEYWORDS = ["prod", "production", "live", "stage", "staging", "main", "master"];

/**
 * Validates a test database URL string against strict fail-closed criteria.
 * Enforces local-only hostnames, strictly isolated database names, and strips credentials.
 *
 * @param {string | undefined} rawUrl
 * @returns {{ sanitizedHost: string, port: string, dbName: string, sanitizedUrl: string }}
 * @throws {Error} if the URL is missing, invalid, remote, or violates isolation rules
 */
export function validateTestDatabaseUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string" || rawUrl.trim() === "") {
    throw new Error(
      "FAIL-CLOSED SAFETY GUARD: TEST_DATABASE_URL environment variable is missing. " +
      "Refusing to execute database tests with fallback defaults. " +
      "You must explicitly provide TEST_DATABASE_URL pointing to an isolated local test database (e.g. mysql://root@127.0.0.1:3306/trulyderma_test)."
    );
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch (err) {
    throw new Error(`FAIL-CLOSED SAFETY GUARD: TEST_DATABASE_URL is not a valid URL: ${err.message}`);
  }

  if (parsed.protocol !== "mysql:") {
    throw new Error(`FAIL-CLOSED SAFETY GUARD: Invalid database protocol '${parsed.protocol}'. Expected 'mysql:'.`);
  }

  const hostname = (parsed.hostname || "").toLowerCase().trim();
  const port = parsed.port || "3306";
  const dbName = parsed.pathname.replace(/^\//, "").trim();

  // 1. Strict Local Hostname Allowlist Check
  if (!LOCAL_HOSTNAMES.has(hostname)) {
    throw new Error(
      `FAIL-CLOSED SAFETY GUARD: Remote database host '${hostname}' rejected. ` +
      "Destructive test execution is strictly restricted to local database hosts (allowlist: localhost, 127.0.0.1, ::1)."
    );
  }

  // 2. Explicit Prohibited Host / Keyword Checks
  for (const prohibitedHost of PROHIBITED_HOSTS) {
    if (hostname === prohibitedHost || hostname.endsWith(`.${prohibitedHost}`)) {
      throw new Error(
        `FAIL-CLOSED SAFETY GUARD: TEST_DATABASE_URL points to a production host (${hostname}). ` +
        "Database tests are strictly prohibited against production infrastructure."
      );
    }
  }

  for (const keyword of PROHIBITED_KEYWORDS) {
    if (hostname.includes(keyword)) {
      throw new Error(
        `FAIL-CLOSED SAFETY GUARD: TEST_DATABASE_URL host (${hostname}) contains prohibited keyword '${keyword}'.`
      );
    }
  }

  // 3. Database Name Verification
  if (!dbName) {
    throw new Error("FAIL-CLOSED SAFETY GUARD: No database name specified in TEST_DATABASE_URL.");
  }

  const lowerDb = dbName.toLowerCase();

  // Refuse production / live / staging names
  for (const keyword of PROHIBITED_KEYWORDS) {
    if (lowerDb.includes(keyword)) {
      throw new Error(
        `FAIL-CLOSED SAFETY GUARD: Target database name '${dbName}' contains prohibited keyword '${keyword}'. ` +
        "Destructive tests cannot run against non-test databases."
      );
    }
  }

  // Refuse standard development database names
  if (lowerDb === "trulyderma" || lowerDb === "trulyderma_dev") {
    throw new Error(
      `FAIL-CLOSED SAFETY GUARD: Refusing to run tests against development database '${dbName}'. ` +
      "Tests require a dedicated test database such as 'trulyderma_test'."
    );
  }

  // Must explicitly contain 'test'
  if (!lowerDb.includes("test")) {
    throw new Error(
      `FAIL-CLOSED SAFETY GUARD: Target database name '${dbName}' does not contain 'test'. ` +
      "Test database name must be explicitly isolated (e.g. 'trulyderma_test')."
    );
  }

  // Sanitized connection string: NEVER leaks user credentials or passwords
  const sanitizedUrl = `mysql://${hostname}:${port}/${dbName}`;

  return {
    sanitizedHost: hostname,
    port,
    dbName,
    sanitizedUrl,
  };
}

/**
 * Verifies live connection to the database and confirms both the active database name
 * and actual server identity before allowing any destructive setup.
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string} expectedDbName
 * @returns {Promise<{ currentDb: string, currentHost: string, currentPort: string, serverVersion: string, versionComment: string }>}
 */
export async function verifyDatabaseIsolation(prisma, expectedDbName) {
  try {
    const result = await prisma.$queryRawUnsafe(
      "SELECT DATABASE() AS currentDb, @@hostname AS currentHost, @@port AS currentPort, @@version AS serverVersion, @@version_comment AS versionComment"
    );

    if (!result || !result[0]) {
      throw new Error("Unable to query active database server identity.");
    }

    const { currentDb, currentHost, currentPort, serverVersion, versionComment } = result[0];

    // 1. Verify Active Database Name
    if (!currentDb || currentDb.toLowerCase() !== expectedDbName.toLowerCase()) {
      throw new Error(
        `FAIL-CLOSED SAFETY GUARD: Database verification mismatch! ` +
        `Active server database is '${currentDb}', but expected test database is '${expectedDbName}'. ` +
        "Halting immediately before destructive execution."
      );
    }

    // 2. Verify Actual Server Identity (not production server)
    const lowerHost = String(currentHost || "").toLowerCase();
    for (const prohibited of PROHIBITED_HOSTS) {
      if (lowerHost === prohibited || lowerHost.includes("truleyderma") || lowerHost.includes("189.72.155")) {
        throw new Error(
          `FAIL-CLOSED SAFETY GUARD: Connected database server identity (${currentHost}) matches production! ` +
          "Halting immediately to protect production database."
        );
      }
    }

    return {
      currentDb,
      currentHost: String(currentHost),
      currentPort: String(currentPort),
      serverVersion: String(serverVersion),
      versionComment: String(versionComment),
    };
  } catch (err) {
    throw new Error(`FAIL-CLOSED SAFETY GUARD: Live database verification failed: ${err.message}`);
  }
}
