const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  console.log("Starting TrulyDerma Phase 1 database seed...");

  // 1. Create Super Admin
  const adminPasswordHash = await bcrypt.hash("TrulyDerma@2026Admin!", 12);
  const admin = await prisma.adminUser.upsert({
    where: { email: "admin@trulyderma.com" },
    update: {
      name: "TrulyDerma Medical Director",
      passwordHash: adminPasswordHash,
      role: "SUPER_ADMIN",
      isActive: true,
    },
    create: {
      name: "TrulyDerma Medical Director",
      email: "admin@trulyderma.com",
      passwordHash: adminPasswordHash,
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });
  console.log("Super Admin seeded:", admin.email);

  // 2. Create Reception Staff
  const receptionPasswordHash = await bcrypt.hash("TrulyReception@2026!", 12);
  const reception = await prisma.adminUser.upsert({
    where: { email: "reception@trulyderma.com" },
    update: {
      name: "Pitampura Reception Desk",
      passwordHash: receptionPasswordHash,
      role: "RECEPTION_STAFF",
      isActive: true,
    },
    create: {
      name: "Pitampura Reception Desk",
      email: "reception@trulyderma.com",
      passwordHash: receptionPasswordHash,
      role: "RECEPTION_STAFF",
      isActive: true,
    },
  });
  console.log("Reception Staff seeded:", reception.email);

  // 3. Seed Synthetic Test Bookings
  const sampleBookings = [
    {
      referenceCode: "TD-2026-B101",
      patientName: "Aarav Sharma",
      phone: "9810123456",
      email: "aarav.sharma@example.com",
      branchName: "Pitampura Clinic",
      treatmentName: "HydraFacial MD Elite",
      preferredDate: "2026-11-25",
      timeSlot: "Morning (10:30 AM - 1:00 PM)",
      concerns: "Skin dullness and blackhead congestion",
      status: "NEW",
    },
    {
      referenceCode: "TD-2026-B102",
      patientName: "Priya Kapoor",
      phone: "9876543210",
      email: "priya.k@example.com",
      branchName: "Rajouri Garden Clinic",
      treatmentName: "Laser Toning & Pigmentation",
      preferredDate: "2026-11-26",
      timeSlot: "Afternoon (1:30 PM - 4:30 PM)",
      concerns: "Sun spots and stubborn melasma on cheeks",
      status: "CONTACTED",
      assignedTo: "reception@trulyderma.com",
    },
    {
      referenceCode: "TD-2026-B103",
      patientName: "Vikram Malhotra",
      phone: "9818812345",
      email: "vikram.m@example.com",
      branchName: "Pitampura Clinic",
      treatmentName: "GFC Hair Rejuvenation Therapy",
      preferredDate: "2026-11-27",
      timeSlot: "Evening (5:00 PM - 7:30 PM)",
      concerns: "Crown thinning and scalp hairline recession",
      status: "CONFIRMED",
      assignedTo: "reception@trulyderma.com",
    },
  ];

  for (const b of sampleBookings) {
    const createdBooking = await prisma.booking.upsert({
      where: { referenceCode: b.referenceCode },
      update: b,
      create: b,
    });

    // Add note for contacted/confirmed
    if (b.status !== "NEW") {
      await prisma.enquiryNote.create({
        data: {
          bookingId: createdBooking.id,
          adminUserId: admin.id,
          note: `Patient contacted via telephone. Confirmed consultation slot for ${b.preferredDate} at ${b.branchName}.`,
        },
      });
    }
  }
  console.log("Synthetic test bookings seeded.");

  // 4. Seed Synthetic Contact Enquiries
  const sampleEnquiries = [
    {
      referenceCode: "TD-2026-C201",
      name: "Rohan Khanna",
      phone: "9811122334",
      email: "rohan.khanna@example.com",
      subject: "Alma Soprano Titanium Inquiry",
      message: "Wanted to know pricing packages for full-body laser hair removal and number of recommended sessions.",
      status: "NEW",
    },
    {
      referenceCode: "TD-2026-C202",
      name: "Sneha Patel",
      phone: "9988776655",
      email: "sneha.p@example.com",
      subject: "Bridal Red Carpet Medi-Facial",
      message: "Wedding scheduled in 3 weeks. Need consultation on best facial protocol for instant glow.",
      status: "CONTACTED",
      assignedTo: "admin@trulyderma.com",
    },
  ];

  for (const c of sampleEnquiries) {
    const createdEnquiry = await prisma.contactEnquiry.upsert({
      where: { referenceCode: c.referenceCode },
      update: c,
      create: c,
    });

    if (c.status === "CONTACTED") {
      await prisma.enquiryNote.create({
        data: {
          contactEnquiryId: createdEnquiry.id,
          adminUserId: admin.id,
          note: "Replied via WhatsApp concierge detailing the Red Carpet Medi-Facial pre-bridal protocol.",
        },
      });
    }
  }
  console.log("Synthetic test contact enquiries seeded.");

  console.log("Phase 1 database seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
