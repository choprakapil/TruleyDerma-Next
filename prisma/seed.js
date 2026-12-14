const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const { seedCms } = require("./seedCms");

const prisma = new PrismaClient();

async function main() {
  console.log("Starting TrulyDerma production-safe database seed...");

  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@trulyderma.com";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "TrulyDerma@2026Admin!";
  const receptionEmail = process.env.SEED_RECEPTION_EMAIL || "reception@trulyderma.com";
  const receptionPassword = process.env.SEED_RECEPTION_PASSWORD || "TrulyReception@2026!";

  const existingAdmin = await prisma.adminUser.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    await prisma.adminUser.create({
      data: {
        name: "TrulyDerma Medical Director",
        email: adminEmail,
        passwordHash: await bcrypt.hash(adminPassword, 12),
        role: "SUPER_ADMIN",
        isActive: true,
      },
    });
    console.log("✓ Super Admin created:", adminEmail);
  } else {
    console.log("✓ Super Admin already exists (preserved):", adminEmail);
  }

  const existingReception = await prisma.adminUser.findUnique({ where: { email: receptionEmail } });
  if (!existingReception) {
    await prisma.adminUser.create({
      data: {
        name: "Pitampura Reception Desk",
        email: receptionEmail,
        passwordHash: await bcrypt.hash(receptionPassword, 12),
        role: "RECEPTION_STAFF",
        isActive: true,
      },
    });
    console.log("✓ Reception Staff created:", receptionEmail);
  } else {
    console.log("✓ Reception Staff already exists (preserved):", receptionEmail);
  }

  // Idempotently populate CMS tables from live /content/*.json (never overwrites edited CMS data)
  await seedCms(prisma);

  console.log("TrulyDerma database seed completed (no dummy bookings/enquiries inserted).");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
