/**
 * Idempotent CMS Seed Script for TrulyDerma
 * Imports all structured content from /content/*.json into MySQL via Prisma.
 * Safe to run repeatedly: only creates missing records and never overwrites
 * edits already made in the Admin Panel.
 */

const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

let prisma;
const CONTENT_DIR = path.join(__dirname, "..", "content");
const PUBLIC_IMAGES_DIR = path.join(__dirname, "..", "public", "images");

function readJson(filename) {
  return JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, filename), "utf8"));
}

async function seedSetting(key, label, data) {
  const existing = await prisma.websiteSetting.findUnique({ where: { key } });
  if (!existing) {
    await prisma.websiteSetting.create({
      data: { key, label, data },
    });
    return true;
  }
  return false;
}

async function seedPageWithSections(slug, title, metaTitle, metaDescription, sections) {
  let page = await prisma.page.findUnique({ where: { slug } });
  if (!page) {
    page = await prisma.page.create({
      data: { slug, title, metaTitle, metaDescription, status: "PUBLISHED" },
    });
  }

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    const existing = await prisma.pageSection.findUnique({
      where: { pageId_sectionKey: { pageId: page.id, sectionKey: sec.sectionKey } },
    });
    if (!existing) {
      await prisma.pageSection.create({
        data: {
          pageId: page.id,
          sectionKey: sec.sectionKey,
          label: sec.label,
          content: sec.content,
          sortOrder: sec.sortOrder !== undefined ? sec.sortOrder : i,
          isVisible: sec.isVisible !== undefined ? sec.isVisible : true,
          status: "PUBLISHED",
        },
      });
    }
  }
}

function walkImages(dir, baseUrl = "/images") {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const url = `${baseUrl}/${entry.name}`;
    if (entry.isDirectory()) {
      results.push(...walkImages(full, url));
    } else if (/\.(png|jpe?g|webp|gif|svg)$/i.test(entry.name)) {
      const stat = fs.statSync(full);
      const ext = path.extname(entry.name).toLowerCase().replace(".", "");
      const mimeMap = {
        png: "image/png",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        webp: "image/webp",
        gif: "image/gif",
        svg: "image/svg+xml",
      };
      let category = "GENERAL";
      if (url.includes("/treatments/")) category = "TREATMENTS";
      else if (url.includes("/patients_slider/")) category = "BEFORE_AFTER";
      else if (url.includes("Doctor") || url.includes("dr-")) category = "DOCTORS";
      results.push({
        filename: entry.name,
        originalName: entry.name,
        url,
        mimeType: mimeMap[ext] || "image/jpeg",
        sizeBytes: stat.size,
        category,
        altText: entry.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "),
      });
    }
  }
  return results;
}

async function seedCms(client) {
  const ownsClient = !client;
  prisma = client || new PrismaClient();
  console.log("Starting TrulyDerma CMS seed from /content/*.json...");

  const site = readJson("site.json");
  const navigation = readJson("navigation.json");
  const footer = readJson("footer.json");
  const common = readJson("common.json");
  const booking = readJson("booking.json");
  const messages = readJson("messages.json");
  const seo = readJson("seo.json");
  const home = readJson("home.json");
  const about = readJson("about.json");
  const contact = readJson("contact.json");
  const branches = readJson("branches.json");
  const treatmentsData = readJson("treatments.json");
  const blogsData = readJson("blogs.json");
  const testimonials = readJson("testimonials.json");
  const faqs = readJson("faqs.json");

  // 1. Website Settings
  await seedSetting("site_meta", "Site Metadata & Branding", site.meta);
  await seedSetting("contact_info", "Clinic Contact & Socials", site.contact);
  await seedSetting("booking_config", "Booking Modal & Slots", booking);
  await seedSetting("messages_config", "System Messages & WhatsApp Templates", messages);
  await seedSetting("common_labels", "Common UI Labels & Badges", common);
  await seedSetting("footer_config", "Footer Copyright & Disclaimer", {
    copyright: footer.copyright,
    disclaimer: footer.disclaimer,
    socials: footer.socials,
  });
  await seedSetting("navigation_config", "Header & Footer Navigation Tree", navigation);
  await seedSetting("seo_config", "Global SEO Defaults", seo);
  console.log("✓ WebsiteSettings seeded");

  // 2. Navigation Items (only seed if empty)
  const navCount = await prisma.navigationItem.count();
  if (navCount === 0) {
    const navItems = [];
    (navigation.headerNav || []).forEach((item, idx) => {
      navItems.push({ location: "HEADER", label: item.label || item.name, href: item.href, sortOrder: idx });
    });
    const fl = footer.footerLinks || navigation.footerLinks || {};
    (fl.navigation || []).forEach((item, idx) => {
      navItems.push({ location: "FOOTER_NAV", label: item.label || item.name, href: item.href, sortOrder: idx });
    });
    (fl.treatments || []).forEach((item, idx) => {
      navItems.push({ location: "FOOTER_TREATMENTS", label: item.label || item.name, href: item.href, sortOrder: idx });
    });
    (fl.legal || []).forEach((item, idx) => {
      navItems.push({ location: "FOOTER_LEGAL", label: item.label || item.name, href: item.href, sortOrder: idx });
    });
    if (navItems.length > 0) {
      await prisma.navigationItem.createMany({ data: navItems });
    }
  }
  console.log("✓ NavigationItems seeded");

  // 3. Branches
  for (let i = 0; i < branches.length; i++) {
    const b = branches[i];
    const slug = b.slug || b.id;
    const existing = await prisma.branch.findUnique({ where: { slug } });
    if (!existing) {
      await prisma.branch.create({
        data: {
          slug,
          name: b.name,
          fullName: b.fullName || b.name,
          city: b.city,
          address: b.address,
          shortAddress: b.shortAddress || b.address,
          landmark: b.landmark || null,
          pincode: b.pincode || null,
          phone: b.phone,
          mapQuery: b.mapQuery || null,
          mapEmbedUrl: b.mapEmbedUrl || null,
          metroStation: b.metroStation || null,
          parking: b.parking || null,
          hours: site.contact?.hours || "Mon - Sat: 10:30 AM - 8:00 PM",
          sortOrder: i,
          isActive: true,
        },
      });
    }
  }
  console.log("✓ Branches seeded");

  // 4. Doctor Profile
  const doc = site.doctor;
  if (doc) {
    const existingDoc = await prisma.doctor.findUnique({ where: { slug: "dr-megha-aggarwal" } });
    if (!existingDoc) {
      await prisma.doctor.create({
        data: {
          slug: "dr-megha-aggarwal",
          name: doc.name,
          honorific: doc.honorific || null,
          role: doc.role,
          title: doc.title || null,
          experience: doc.experience || null,
          image: doc.image || null,
          aboutImage: doc.aboutImage || null,
          secondaryImage: doc.secondaryImage || null,
          imageAlt: doc.imageAlt || doc.name,
          qualifications: doc.qualifications || [],
          credentials: doc.credentials || [],
          stats: doc.stats || [],
          philosophy: doc.philosophy || null,
          bio: doc.bio || null,
          personalNote: doc.personalNote || null,
          signatureTitle: doc.signatureTitle || null,
          availability: doc.availability || [],
          sortOrder: 0,
          isActive: true,
        },
      });
    }
  }
  console.log("✓ Doctor seeded");

  // 5. Treatment Categories & Treatments
  const categoryMap = {};
  for (let i = 0; i < (treatmentsData.categories || []).length; i++) {
    const cat = treatmentsData.categories[i];
    const catSlug = cat.slug || cat.id;
    const count = (treatmentsData.treatments || []).filter((t) => t.categoryKey === catSlug).length;
    const dynamicBadge = `${count} Treatment${count === 1 ? "" : "s"}`;
    let record = await prisma.treatmentCategory.findUnique({ where: { slug: catSlug } });
    if (!record) {
      record = await prisma.treatmentCategory.create({
        data: {
          slug: catSlug,
          name: cat.name,
          title: cat.title,
          tagline: cat.tagline || null,
          description: cat.description || null,
          image: cat.image || null,
          bgBanner: cat.bgBanner || null,
          badge: dynamicBadge,
          sortOrder: i,
          isActive: true,
        },
      });
    } else if (record.badge !== dynamicBadge) {
      record = await prisma.treatmentCategory.update({
        where: { id: record.id },
        data: { badge: dynamicBadge },
      });
    }
    categoryMap[catSlug] = record.id;
    if (cat.id) categoryMap[cat.id] = record.id;
  }

  for (let i = 0; i < (treatmentsData.treatments || []).length; i++) {
    const t = treatmentsData.treatments[i];
    const existing = await prisma.treatment.findUnique({ where: { slug: t.slug } });
    if (!existing) {
      await prisma.treatment.create({
        data: {
          slug: t.slug,
          name: t.name,
          categoryId: categoryMap[t.categoryKey] || null,
          categoryKey: t.categoryKey,
          categoryName: t.category,
          plainHeadline: t.plainHeadline || null,
          tagline: t.tagline || null,
          badge: t.badge || null,
          description: t.description || "",
          heroImage: t.heroImage || null,
          sessionDuration: t.sessionDuration || null,
          downtime: t.downtime || null,
          suitableFor: t.suitableFor || [],
          highlights: t.highlights || [],
          procedureSteps: t.procedureSteps || [],
          preCareTips: t.preCareTips || [],
          postCareTips: t.postCareTips || [],
          metaTitle: `${t.name} | Truly Derma Clinic`,
          metaDescription: t.tagline || t.description?.slice(0, 155) || "",
          status: "PUBLISHED",
          sortOrder: i,
          isFeatured: i < 4,
        },
      });
    }
  }
  console.log("✓ TreatmentCategories & Treatments seeded");

  // 6. Blogs
  for (let i = 0; i < (blogsData.blogs || []).length; i++) {
    const b = blogsData.blogs[i];
    const existing = await prisma.blogPost.findUnique({ where: { slug: b.slug } });
    if (!existing) {
      await prisma.blogPost.create({
        data: {
          slug: b.slug,
          title: b.title,
          category: b.category || "Dermatology",
          dateLabel: b.date || "",
          readTime: b.readTime || "4 min read",
          author: b.author || "Dr. Megha Aggarwal",
          authorTitle: b.authorTitle || "Founder, Truly Derma",
          image: b.image || null,
          excerpt: b.excerpt || "",
          content: b.content || [],
          metaTitle: `${b.title} | Truly Derma`,
          metaDescription: b.excerpt || "",
          status: "PUBLISHED",
          sortOrder: i,
        },
      });
    }
  }
  console.log("✓ BlogPosts seeded");

  // 7. Testimonials (only if empty)
  const testCount = await prisma.testimonial.count();
  if (testCount === 0) {
    for (let i = 0; i < testimonials.length; i++) {
      const r = testimonials[i];
      await prisma.testimonial.create({
        data: {
          legacyId: typeof r.id === "number" ? r.id : i + 1,
          author: r.author || r.patientName,
          patientName: r.patientName || r.author,
          category: r.category || "skin",
          badge: r.badge || null,
          treatment: r.treatment || null,
          treatmentSlug: r.treatmentSlug || null,
          rating: r.rating || 5,
          branch: r.branch || null,
          city: r.city || null,
          relativeTime: r.relativeTime || null,
          dateLabel: r.date || "Verified Patient",
          reviewCount: r.reviewCount || null,
          isLocalGuide: Boolean(r.isLocalGuide),
          avatarBg: r.avatarBg || "bg-[#4285F4]",
          comment: r.comment,
          doctorReply: r.doctorReply || r.ownerReply?.text || null,
          ownerReply: r.ownerReply || null,
          status: "PUBLISHED",
          sortOrder: i,
        },
      });
    }
  }
  console.log("✓ Testimonials seeded");

  // 8. Before/After Cases
  const galleryIds = new Set((home.patientGallery || []).map((g) => g.id));
  const sliderCases = home.beforeAfter?.cases || [];
  const allCasesMap = new Map();
  sliderCases.forEach((c, idx) => allCasesMap.set(c.id, { ...c, showInSlider: true, sortOrder: idx }));
  (home.patientGallery || []).forEach((c, idx) => {
    const prev = allCasesMap.get(c.id);
    allCasesMap.set(c.id, {
      ...c,
      showInSlider: prev ? true : false,
      showInGallery: true,
      sortOrder: prev ? prev.sortOrder : idx,
    });
  });

  for (const c of allCasesMap.values()) {
    const slug = c.id;
    const existing = await prisma.beforeAfterCase.findUnique({ where: { slug } });
    if (!existing) {
      await prisma.beforeAfterCase.create({
        data: {
          slug,
          title: c.title,
          treatment: c.treatment,
          treatmentSlug: c.treatmentSlug || null,
          category: c.category || "skin",
          beforeImage: c.before,
          afterImage: c.after,
          combinedImage: c.combined || null,
          concern: c.concern || null,
          result: c.result || null,
          timeframe: c.timeframe || null,
          sessions: c.sessions || null,
          badge: c.badge || null,
          notes: c.notes || null,
          showInSlider: Boolean(c.showInSlider),
          showInGallery: galleryIds.has(c.id) || Boolean(c.showInGallery),
          status: "PUBLISHED",
          sortOrder: c.sortOrder || 0,
        },
      });
    }
  }
  console.log("✓ BeforeAfterCases seeded");

  // 9. FAQs (only if empty)
  const faqCount = await prisma.faqItem.count();
  if (faqCount === 0) {
    let order = 0;
    for (const group of faqs) {
      for (const item of group.questions || []) {
        await prisma.faqItem.create({
          data: {
            category: group.category,
            question: item.q,
            answer: item.a,
            sortOrder: order++,
            isVisible: true,
          },
        });
      }
    }
  }
  console.log("✓ FaqItems seeded");

  // 10. Pages & PageSections
  await seedPageWithSections(
    "home",
    "Homepage",
    seo.pages?.home?.title || site.meta?.defaultTitle,
    seo.pages?.home?.description || site.meta?.defaultDescription,
    [
      { sectionKey: "hero", label: "Hero Slider & Quick Form", content: home.hero, sortOrder: 0, isVisible: true },
      { sectionKey: "whyChooseUs", label: "Why Choose Us", content: home.whyChooseUs, sortOrder: 1, isVisible: true },
      { sectionKey: "doctorBio", label: "Doctor Bio Header", content: { pill: home.doctorBio?.pill, title: home.doctorBio?.title }, sortOrder: 2, isVisible: true },
      { sectionKey: "pinnedShowcase", label: "Treatments Showcase Header", content: home.pinnedShowcase, sortOrder: 3, isVisible: true },
      {
        sectionKey: "beforeAfter",
        label: "Before & After Header",
        content: { pill: home.beforeAfter?.pill, title: home.beforeAfter?.title, subtitle: home.beforeAfter?.subtitle },
        sortOrder: 4,
        isVisible: true,
      },
      {
        sectionKey: "testimonials",
        label: "Testimonials Header & Rating",
        content: {
          pill: home.testimonials?.pill,
          title: home.testimonials?.title,
          subtitle: home.testimonials?.subtitle,
          aggregateRating: home.testimonials?.aggregateRating,
          totalReviews: home.testimonials?.totalReviews,
        },
        sortOrder: 5,
        isVisible: true,
      },
      { sectionKey: "blogSection", label: "Blog Section Header", content: home.blogSection, sortOrder: 6, isVisible: true },
      { sectionKey: "ctaBanner", label: "Bottom CTA Banner", content: home.ctaBanner, sortOrder: 7, isVisible: true },
      { sectionKey: "brandPhilosophy", label: "Brand Philosophy (Optional)", content: home.brandPhilosophy, sortOrder: 8, isVisible: false },
      { sectionKey: "technologyShowcase", label: "Technology & 3-Step Protocol (Optional)", content: home.technologyShowcase, sortOrder: 9, isVisible: false },
      { sectionKey: "skinQuiz", label: "Interactive Skin Quiz (Optional)", content: home.skinQuiz, sortOrder: 10, isVisible: false },
    ]
  );

  await seedPageWithSections(
    "about",
    "About Us",
    about.meta?.title || seo.pages?.about?.title,
    about.meta?.description || seo.pages?.about?.description,
    [
      { sectionKey: "hero", label: "About Hero", content: about.hero },
      { sectionKey: "missionVision", label: "Mission, Vision & Core Values", content: about.missionVision },
      { sectionKey: "doctorSpotlight", label: "Doctor Letter & Credentials", content: about.doctorSpotlight },
      { sectionKey: "cta", label: "About Bottom CTA", content: about.cta },
    ]
  );

  await seedPageWithSections(
    "contact",
    "Contact Page",
    contact.meta?.title || seo.pages?.contact?.title,
    contact.meta?.description || seo.pages?.contact?.description,
    [
      { sectionKey: "hero", label: "Contact Hero", content: contact.hero },
      { sectionKey: "bookingForm", label: "Contact Form & Services", content: contact.bookingForm },
      {
        sectionKey: "details",
        label: "Contact Hours & Phone Lines",
        content: {
          phoneLines: contact.phoneLines,
          whatsappDisplay: contact.whatsappDisplay,
          whatsappUrl: contact.whatsappUrl,
          email: contact.email,
          hours: contact.hours,
        },
      },
    ]
  );

  await seedPageWithSections(
    "treatments-hub",
    "Treatments Hub Page",
    treatmentsData.hub?.meta?.title || seo.pages?.treatments?.title,
    treatmentsData.hub?.meta?.description || seo.pages?.treatments?.description,
    [
      { sectionKey: "hero", label: "Treatments Hero", content: treatmentsData.hub?.hero || {} },
      { sectionKey: "guarantee", label: "Medical Guarantee Banner", content: treatmentsData.hub?.guarantee || {} },
    ]
  );

  await seedPageWithSections(
    "blogs-hub",
    "Blogs Hub Page",
    blogsData.hub?.meta?.title || seo.pages?.blogs?.title,
    blogsData.hub?.meta?.description || seo.pages?.blogs?.description,
    [{ sectionKey: "hero", label: "Blogs Hero", content: blogsData.hub?.hero || {} }]
  );

  await seedPageWithSections(
    "privacy-policy",
    "Privacy Policy",
    seo.pages?.privacyPolicy?.meta?.title,
    seo.pages?.privacyPolicy?.meta?.description,
    [{ sectionKey: "legal", label: "Privacy Policy Content", content: seo.pages?.privacyPolicy || {} }]
  );

  await seedPageWithSections(
    "terms-of-service",
    "Terms of Service",
    seo.pages?.termsOfService?.meta?.title,
    seo.pages?.termsOfService?.meta?.description,
    [{ sectionKey: "legal", label: "Terms of Service Content", content: seo.pages?.termsOfService || {} }]
  );
  console.log("✓ Pages & PageSections seeded");

  // 11. Media Assets (scan /public/images)
  const images = walkImages(PUBLIC_IMAGES_DIR);
  for (const img of images) {
    const existing = await prisma.mediaAsset.findUnique({ where: { url: img.url } });
    if (!existing) {
      await prisma.mediaAsset.create({ data: img });
    }
  }
  console.log(`✓ MediaAssets seeded (${images.length} images scanned)`);

  console.log("TrulyDerma CMS seed completed cleanly.");
  if (ownsClient) {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  seedCms()
    .catch((err) => {
      console.error("CMS Seed Error:", err);
      process.exit(1);
    });
}

module.exports = { seedCms };
