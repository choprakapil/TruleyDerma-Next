// TrulyDerma Content Architecture Validation Script
// Verifies all 15 JSON content files for JSON validity, schema completeness, and link integrity

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONTENT_DIR = path.join(__dirname, "..", "content");

let totalAssertions = 0;
let passedAssertions = 0;
let failedAssertions = 0;

function assert(condition, message, details = "") {
  totalAssertions++;
  if (condition) {
    passedAssertions++;
    console.log(`  ✅ PASS: ${message}`);
  } else {
    failedAssertions++;
    console.error(`  ❌ FAIL: ${message}${details ? " - " + details : ""}`);
  }
}

console.log("\n=======================================================");
console.log("   TRULYDERMA CENTRAL CONTENT ARCHITECTURE VALIDATION");
console.log("=======================================================\n");

const REQUIRED_FILES = [
  "site.json",
  "navigation.json",
  "footer.json",
  "common.json",
  "home.json",
  "about.json",
  "contact.json",
  "booking.json",
  "treatments.json",
  "branches.json",
  "testimonials.json",
  "faqs.json",
  "blogs.json",
  "seo.json",
  "messages.json",
];

const loadedContent = {};

console.log("▶ SUITE 1: JSON File Existence & Parse Validity");
for (const fileName of REQUIRED_FILES) {
  const filePath = path.join(CONTENT_DIR, fileName);
  const exists = fs.existsSync(filePath);
  assert(exists, `File exists: content/${fileName}`);

  if (exists) {
    try {
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw);
      loadedContent[fileName] = parsed;
      assert(parsed && typeof parsed === "object", `Valid JSON structure: content/${fileName}`);
    } catch (err) {
      assert(false, `Valid JSON structure: content/${fileName}`, err.message);
    }
  }
}

console.log("\n▶ SUITE 2: Content Schema & Required Metadata Completeness");

// 2.1 site.json
const site = loadedContent["site.json"] || {};
assert(site.meta && site.meta.name === "Truly Derma Clinic", "site.json: clinic name matches 'Truly Derma Clinic'");
assert(site.meta && site.meta.domain.includes("trulyderma.com"), "site.json: domain includes 'trulyderma.com'");
assert(site.contact && site.contact.phone, "site.json: clinic contact phone is defined");
assert(site.contact && site.contact.whatsapp, "site.json: clinic WhatsApp number is defined");
assert(site.doctor && site.doctor.name === "Dr. Megha Aggarwal", "site.json: doctor name is Dr. Megha Aggarwal");
assert(site.doctor && site.doctor.qualifications, "site.json: doctor qualifications are defined");

// 2.2 branches.json
const branches = loadedContent["branches.json"] || [];
assert(Array.isArray(branches) && branches.length >= 2, "branches.json: contains at least 2 branches", `Count: ${branches.length}`);
branches.forEach((b, idx) => {
  assert(b.name && b.slug && b.address && b.phone, `branches.json: branch[${idx}] '${b.name}' has name, slug, address, phone`);
});

// 2.3 treatments.json
const treatmentsData = loadedContent["treatments.json"] || {};
assert(Array.isArray(treatmentsData.categories) && treatmentsData.categories.length >= 5, "treatments.json: categories count >= 5");
assert(Array.isArray(treatmentsData.treatments) && treatmentsData.treatments.length >= 35, "treatments.json: contains all 35 treatments", `Count: ${treatmentsData.treatments?.length}`);
const treatmentSlugSet = new Set(treatmentsData.treatments?.map((t) => t.slug) || []);
assert(treatmentSlugSet.size === treatmentsData.treatments?.length, "treatments.json: zero duplicate treatment slugs");
treatmentsData.treatments?.forEach((t, idx) => {
  assert(t.slug && t.name && t.category && t.description, `treatments.json: treatment[${idx}] '${t.name}' has slug, category, description`);
});

// 2.4 testimonials.json
const testimonials = loadedContent["testimonials.json"] || [];
assert(Array.isArray(testimonials) && testimonials.length >= 6, "testimonials.json: contains at least 6 testimonials", `Count: ${testimonials.length}`);
testimonials.forEach((tm, idx) => {
  assert(tm.author && tm.rating >= 4 && tm.comment, `testimonials.json: testimonial[${idx}] '${tm.author}' valid`);
});

// 2.5 blogs.json
const blogsData = loadedContent["blogs.json"] || {};
assert(Array.isArray(blogsData.blogs) && blogsData.blogs.length >= 3, "blogs.json: contains at least 3 clinical articles");
blogsData.blogs?.forEach((b, idx) => {
  assert(b.slug && b.title && b.excerpt && b.author, `blogs.json: blog[${idx}] '${b.title}' valid`);
});

// 2.6 faqs.json
const faqs = loadedContent["faqs.json"] || [];
assert(Array.isArray(faqs) && faqs.length >= 1, "faqs.json: contains FAQ categories array");
faqs.forEach((faqGroup, idx) => {
  assert(faqGroup.category && Array.isArray(faqGroup.questions) && faqGroup.questions.length > 0, `faqs.json: category[${idx}] '${faqGroup.category}' valid`);
});

// 2.7 home.json
const home = loadedContent["home.json"] || {};
assert(home.hero && home.hero.mainTitle, "home.json: hero mainTitle is defined");
assert(home.brandPhilosophy && home.brandPhilosophy.title, "home.json: brandPhilosophy is defined");
assert(home.whyChooseUs && Array.isArray(home.whyChooseUs.items), "home.json: whyChooseUs items exist");
assert(home.technologyShowcase && Array.isArray(home.technologyShowcase.techSteps), "home.json: technologyShowcase steps exist");
assert(home.beforeAfter && Array.isArray(home.beforeAfter.cases), "home.json: beforeAfter cases exist");
assert(home.skinQuiz && Array.isArray(home.skinQuiz.questions), "home.json: skinQuiz questions exist");

// 2.8 about.json
const about = loadedContent["about.json"] || {};
assert(about.hero && about.hero.badge, "about.json: hero badge defined");
assert(about.missionVision && about.missionVision.missionTitle, "about.json: missionVision defined");
assert(about.doctorSpotlight && about.doctorSpotlight.badge, "about.json: doctorSpotlight defined");

// 2.9 contact.json
const contact = loadedContent["contact.json"] || {};
assert(contact.hero && contact.hero.title, "contact.json: hero title defined");
assert(contact.bookingForm && contact.bookingForm.title, "contact.json: bookingForm defined");

// 2.10 booking.json
const booking = loadedContent["booking.json"] || {};
assert(booking.modalTitle && booking.fields, "booking.json: modalTitle and fields defined");
assert(booking.fields.name && booking.fields.phone && booking.fields.consent, "booking.json: mandatory form fields defined");
assert(booking.buttons && booking.buttons.submit, "booking.json: submit button defined");

// 2.11 seo.json
const seo = loadedContent["seo.json"] || {};
assert(seo.default && seo.default.defaultTitle, "seo.json: defaultTitle defined");
assert(seo.pages && seo.pages.home && seo.pages.about && seo.pages.contact && seo.pages.treatments, "seo.json: page meta definitions exist");

// 2.12 messages.json
const messages = loadedContent["messages.json"] || {};
assert(messages.validation && messages.validation.nameRequired, "messages.json: validation error messages defined");
assert(messages.feedback && messages.feedback.bookingSuccess, "messages.json: feedback strings defined");
assert(messages.whatsApp && messages.whatsApp.clinicNumber === "917591055566", "messages.json: WhatsApp clinic number is 917591055566");

// 2.13 navigation.json
const nav = loadedContent["navigation.json"] || {};
assert(Array.isArray(nav.headerNav) && nav.headerNav.length >= 4, "navigation.json: headerNav items exist");
assert(nav.footerLinks && typeof nav.footerLinks === "object", "navigation.json: footerLinks columns exist");

// 2.14 footer.json
const footer = loadedContent["footer.json"] || {};
assert(footer.copyright && footer.disclaimer, "footer.json: copyright and disclaimer defined");

// 2.15 common.json
const common = loadedContent["common.json"] || {};
assert(common.labels && common.labels.bookConsultation, "common.json: bookConsultation label defined");
assert(common.badges && common.badges.usFdaApproved, "common.json: usFdaApproved badge defined");

console.log("\n▶ SUITE 3: Internal Route & Navigation Integrity");
const expectedRoutes = ["/", "/about-us", "/treatments", "/contact", "/blogs"];
nav.headerNav?.forEach((item) => {
  if (item.href && item.href.startsWith("/")) {
    assert(
      expectedRoutes.includes(item.href) || item.href === "/",
      `navigation.json: nav link '${item.href}' targets valid application route`
    );
  }
});

// Validate all treatment slugs have valid format
treatmentsData.treatments?.forEach((t) => {
  assert(/^[a-z0-9\-]+$/.test(t.slug), `treatments.json: slug '${t.slug}' is URL-safe`);
});

console.log("\n=======================================================");
console.log(`VALIDATION COMPLETE: ${passedAssertions}/${totalAssertions} PASSED, ${failedAssertions} FAILED`);
console.log("=======================================================\n");

if (failedAssertions > 0) {
  process.exit(1);
}
