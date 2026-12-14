// Server-only CMS Data Layer for TrulyDerma
// Queries MySQL via Prisma with Next.js unstable_cache + tag invalidation,
// supports Draft/Preview mode, and falls back gracefully to /content/*.json.

import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import prisma from "./prisma";
import { CMS_CACHE_TAG } from "./adminApi";
import staticContent from "./content";

function pickSetting(settingsMap, key, fallback, preview) {
  const row = settingsMap.get(key);
  if (!row) return fallback;
  if (preview && row.draftData && typeof row.draftData === "object") {
    return row.draftData;
  }
  return row.data ?? fallback;
}

function pickSection(sectionsMap, sectionKey, fallback, preview) {
  const sec = sectionsMap.get(sectionKey);
  if (!sec) return fallback;
  if (!sec.isVisible && !preview) return null;
  if (preview && sec.draftContent && typeof sec.draftContent === "object") {
    return sec.draftContent;
  }
  return sec.content ?? fallback;
}

function mapTreatment(row, preview) {
  const src = preview && row.draftData && typeof row.draftData === "object"
    ? { ...row, ...row.draftData }
    : row;

  return {
    id: src.slug || row.id,
    dbId: row.id,
    slug: src.slug,
    name: src.name,
    category: src.categoryName || row.categoryName,
    categoryKey: src.categoryKey || row.categoryKey,
    plainHeadline: src.plainHeadline || "",
    tagline: src.tagline || "",
    badge: src.badge || "",
    description: src.description || "",
    heroImage: src.heroImage || "/images/treatments/hydra-facial.png",
    sessionDuration: src.sessionDuration || "",
    downtime: src.downtime || "",
    suitableFor: Array.isArray(src.suitableFor) ? src.suitableFor : [],
    highlights: Array.isArray(src.highlights) ? src.highlights : [],
    procedureSteps: Array.isArray(src.procedureSteps) ? src.procedureSteps : [],
    preCareTips: Array.isArray(src.preCareTips) ? src.preCareTips : [],
    postCareTips: Array.isArray(src.postCareTips) ? src.postCareTips : [],
    metaTitle: src.metaTitle || `${src.name} | Truly Derma Clinic`,
    metaDescription: src.metaDescription || src.tagline || "",
    status: row.status,
  };
}

function mapBlog(row, preview) {
  const src = preview && row.draftData && typeof row.draftData === "object"
    ? { ...row, ...row.draftData }
    : row;

  return {
    id: src.slug || row.id,
    dbId: row.id,
    slug: src.slug,
    title: src.title,
    category: src.category,
    date: src.dateLabel || "",
    readTime: src.readTime || "4 min read",
    author: src.author || "Dr. Megha Aggarwal",
    authorTitle: src.authorTitle || "Founder, Truly Derma",
    image: src.image || "/images/treatments/hydra-facial.png",
    excerpt: src.excerpt || "",
    content: Array.isArray(src.content) ? src.content : [],
    metaTitle: src.metaTitle || src.title,
    metaDescription: src.metaDescription || src.excerpt || "",
    status: row.status,
  };
}

async function fetchSiteBundleFromDb(preview = false) {
  try {
    const statusFilter = preview ? { in: ["PUBLISHED", "DRAFT"] } : "PUBLISHED";

    const [
      settingsRows,
      navRows,
      branchRows,
      doctorRow,
      categoryRows,
      treatmentRows,
      blogRows,
      testimonialRows,
      caseRows,
      faqRows,
      pageRows,
    ] = await Promise.all([
      prisma.websiteSetting.findMany(),
      prisma.navigationItem.findMany({
        where: { isVisible: true },
        orderBy: [{ location: "asc" }, { sortOrder: "asc" }],
      }),
      prisma.branch.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.doctor.findFirst({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.treatmentCategory.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.treatment.findMany({
        where: { status: statusFilter },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.blogPost.findMany({
        where: { status: statusFilter },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.testimonial.findMany({
        where: { status: statusFilter },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.beforeAfterCase.findMany({
        where: { status: statusFilter },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.faqItem.findMany({
        where: { isVisible: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.page.findMany({
        include: { sections: { orderBy: { sortOrder: "asc" } } },
      }),
    ]);

    const settingsMap = new Map(settingsRows.map((r) => [r.key, r]));
    const pagesMap = new Map(
      pageRows.map((p) => [p.slug, { page: p, sections: new Map(p.sections.map((s) => [s.sectionKey, s])) }])
    );

    // 1. Settings
    const siteMeta = pickSetting(settingsMap, "site_meta", staticContent.siteMeta, preview);
    const contactSettings = pickSetting(settingsMap, "contact_info", staticContent.clinicContact, preview);
    const bookingContent = pickSetting(settingsMap, "booking_config", staticContent.bookingContent, preview);
    const messagesContent = pickSetting(settingsMap, "messages_config", staticContent.messagesContent, preview);
    const commonContent = pickSetting(settingsMap, "common_labels", staticContent.commonContent, preview);
    const footerConfig = pickSetting(settingsMap, "footer_config", staticContent.footerContent, preview);
    const navConfig = pickSetting(settingsMap, "navigation_config", staticContent.siteNavigation, preview);
    const seoContent = pickSetting(settingsMap, "seo_config", staticContent.seoContent, preview);

    // 2. Branches
    const branchesContent =
      branchRows.length > 0
        ? branchRows.map((b) => ({
            id: b.slug,
            dbId: b.id,
            slug: b.slug,
            city: b.city,
            name: b.name,
            fullName: b.fullName,
            address: b.address,
            shortAddress: b.shortAddress,
            landmark: b.landmark,
            pincode: b.pincode,
            phone: b.phone,
            mapQuery: b.mapQuery,
            mapEmbedUrl: b.mapEmbedUrl,
            metroStation: b.metroStation,
            parking: b.parking,
            hours: b.hours,
          }))
        : staticContent.branchesContent;

    const clinicContact = {
      ...contactSettings,
      branches: branchesContent,
    };

    // 3. Doctor
    const doctorProfile = doctorRow
      ? {
          name: doctorRow.name,
          honorific: doctorRow.honorific,
          role: doctorRow.role,
          title: doctorRow.title,
          qualifications: doctorRow.qualifications || staticContent.doctorProfile.qualifications,
          credentials: doctorRow.credentials || staticContent.doctorProfile.credentials,
          experience: doctorRow.experience,
          image: doctorRow.image || "/images/Doctor.png",
          aboutImage: doctorRow.aboutImage || "/images/DrMeghaAggarwal.jpeg",
          imageAlt: doctorRow.imageAlt || doctorRow.name,
          secondaryImage: doctorRow.secondaryImage || "/images/dr-megha.jpg",
          stats: doctorRow.stats || staticContent.doctorProfile.stats,
          philosophy: doctorRow.philosophy || staticContent.doctorProfile.philosophy,
          bio: doctorRow.bio || staticContent.doctorProfile.bio,
          personalNote: doctorRow.personalNote || staticContent.doctorProfile.personalNote,
          signatureTitle: doctorRow.signatureTitle || staticContent.doctorProfile.signatureTitle,
          availability: doctorRow.availability || staticContent.doctorProfile.availability,
        }
      : staticContent.doctorProfile;

    // 4. Treatments & Categories
    const allTreatments =
      treatmentRows.length > 0
        ? treatmentRows.map((t) => mapTreatment(t, preview))
        : staticContent.allTreatments;

    const treatmentCategories =
      categoryRows.length > 0
        ? categoryRows.map((c) => {
            const matching = allTreatments.filter((t) => t.categoryKey === c.slug);
            return {
              id: c.slug,
              dbId: c.id,
              name: c.name,
              title: c.title,
              slug: c.slug,
              tagline: c.tagline || "",
              description: c.description || "",
              image: c.image || matching[0]?.heroImage || "/images/treatments/hydra-facial.png",
              bgBanner: c.bgBanner || "/banners/banner-facial.orig.jpg",
              badge: `${matching.length} Treatment${matching.length === 1 ? "" : "s"}`,
              treatments: matching.map((t) => ({
                name: t.name,
                slug: t.slug,
                tag: t.badge || "",
                image: t.heroImage,
                description: t.tagline || t.description,
              })),
            };
          })
        : staticContent.treatmentCategories;

    // 5. Navigation
    const headerNavFromDb = navRows
      .filter((n) => n.location === "HEADER")
      .map((n) => {
        const existingItem = (navConfig?.headerNav || []).find((x) => x.href === n.href);
        return {
          label: n.label,
          href: n.href,
          ...(existingItem?.isDropdown ? { isDropdown: true, categories: existingItem.categories } : {}),
        };
      });

    const footerNavDb = navRows.filter((n) => n.location === "FOOTER_NAV").map((n) => ({ name: n.label, href: n.href }));
    const footerTreatDb = navRows.filter((n) => n.location === "FOOTER_TREATMENTS").map((n) => ({ name: n.label, href: n.href }));
    const footerLegalDb = navRows.filter((n) => n.location === "FOOTER_LEGAL").map((n) => ({ name: n.label, href: n.href }));

    const siteNavigation = {
      headerNav: headerNavFromDb.length > 0 ? headerNavFromDb : navConfig?.headerNav || staticContent.siteNavigation.headerNav,
      footerLinks: {
        navigation: footerNavDb.length > 0 ? footerNavDb : navConfig?.footerLinks?.navigation || staticContent.siteNavigation.footerLinks.navigation,
        treatments: footerTreatDb.length > 0 ? footerTreatDb : navConfig?.footerLinks?.treatments || staticContent.siteNavigation.footerLinks.treatments,
        legal: footerLegalDb.length > 0 ? footerLegalDb : navConfig?.footerLinks?.legal || staticContent.siteNavigation.footerLinks.legal,
      },
    };

    const footerContent = {
      ...footerConfig,
      footerLinks: siteNavigation.footerLinks,
    };

    // 6. Blogs
    const allBlogs = blogRows.length > 0 ? blogRows.map((b) => mapBlog(b, preview)) : staticContent.allBlogs;

    // 7. Testimonials
    const testimonialsList =
      testimonialRows.length > 0
        ? testimonialRows.map((r) => ({
            id: r.legacyId || r.id,
            dbId: r.id,
            author: r.author,
            patientName: r.patientName,
            category: r.category,
            badge: r.badge,
            treatment: r.treatment,
            treatmentSlug: r.treatmentSlug,
            rating: r.rating,
            branch: r.branch,
            city: r.city,
            relativeTime: r.relativeTime,
            date: r.dateLabel,
            reviewCount: r.reviewCount,
            isLocalGuide: r.isLocalGuide,
            avatarBg: r.avatarBg,
            comment: r.comment,
            doctorReply: r.doctorReply,
            ownerReply: r.ownerReply,
          }))
        : staticContent.testimonialsList;

    // 8. Before/After & Patient Gallery
    const mappedCases =
      caseRows.length > 0
        ? caseRows.map((c) => ({
            id: c.slug,
            dbId: c.id,
            title: c.title,
            treatment: c.treatment,
            treatmentSlug: c.treatmentSlug,
            category: c.category,
            before: c.beforeImage,
            after: c.afterImage,
            combined: c.combinedImage,
            concern: c.concern,
            result: c.result,
            timeframe: c.timeframe,
            sessions: c.sessions,
            badge: c.badge,
            notes: c.notes,
            showInSlider: c.showInSlider,
            showInGallery: c.showInGallery,
          }))
        : null;

    const beforeAfterCases = mappedCases
      ? mappedCases.filter((c) => c.showInSlider)
      : staticContent.beforeAfterCases;
    const patientGalleryPhotos = mappedCases
      ? mappedCases.filter((c) => c.showInGallery)
      : staticContent.patientGalleryPhotos;

    // 9. FAQs
    let allFaqs = staticContent.allFaqs;
    if (faqRows.length > 0) {
      const grouped = new Map();
      for (const f of faqRows) {
        if (!grouped.has(f.category)) grouped.set(f.category, []);
        grouped.get(f.category).push({ q: f.question, a: f.answer });
      }
      allFaqs = Array.from(grouped.entries()).map(([category, questions]) => ({ category, questions }));
    }

    // 10. Pages & PageSections
    const staticHome = staticContent.pagesContent.home;
    const homeEntry = pagesMap.get("home");
    const homeSections = homeEntry?.sections || new Map();

    const homeBeforeAfterHdr = pickSection(homeSections, "beforeAfter", staticHome.beforeAfter, preview);
    const homeTestimonialsHdr = pickSection(homeSections, "testimonials", staticHome.testimonials, preview);
    const homeDoctorBioHdr = pickSection(homeSections, "doctorBio", staticHome.doctorBio, preview);

    const homePage = {
      hero: pickSection(homeSections, "hero", staticHome.hero, preview),
      brandPhilosophy: pickSection(homeSections, "brandPhilosophy", staticHome.brandPhilosophy, preview),
      whyChooseUs: pickSection(homeSections, "whyChooseUs", staticHome.whyChooseUs, preview),
      pinnedShowcase: pickSection(homeSections, "pinnedShowcase", staticHome.pinnedShowcase, preview),
      technologyShowcase: pickSection(homeSections, "technologyShowcase", staticHome.technologyShowcase, preview),
      beforeAfter: homeBeforeAfterHdr ? { ...homeBeforeAfterHdr, cases: beforeAfterCases } : null,
      doctorBio: homeDoctorBioHdr ? { ...homeDoctorBioHdr, doctor: doctorProfile } : null,
      skinQuiz: pickSection(homeSections, "skinQuiz", staticHome.skinQuiz, preview),
      testimonials: homeTestimonialsHdr
        ? { ...homeTestimonialsHdr, reviews: testimonialsList, items: testimonialsList }
        : null,
      patientGallery: patientGalleryPhotos,
      blogSection: pickSection(homeSections, "blogSection", staticHome.blogSection, preview),
      ctaBanner: pickSection(homeSections, "ctaBanner", staticHome.ctaBanner, preview),
      sectionOrder: homeEntry
        ? homeEntry.page.sections.filter((s) => s.isVisible || preview).map((s) => s.sectionKey)
        : [
            "hero",
            "whyChooseUs",
            "doctorBio",
            "pinnedShowcase",
            "beforeAfter",
            "testimonials",
            "blogSection",
            "ctaBanner",
          ],
    };

    const aboutEntry = pagesMap.get("about");
    const aboutSections = aboutEntry?.sections || new Map();
    const staticAbout = staticContent.pagesContent.about;
    const aboutPage = {
      meta: {
        title: aboutEntry?.page?.metaTitle || staticAbout.meta.title,
        description: aboutEntry?.page?.metaDescription || staticAbout.meta.description,
      },
      hero: pickSection(aboutSections, "hero", staticAbout.hero, preview),
      missionVision: pickSection(aboutSections, "missionVision", staticAbout.missionVision, preview),
      doctorSpotlight: pickSection(aboutSections, "doctorSpotlight", staticAbout.doctorSpotlight, preview),
      cta: pickSection(aboutSections, "cta", staticAbout.cta, preview),
    };

    const contactEntry = pagesMap.get("contact");
    const contactSections = contactEntry?.sections || new Map();
    const staticContact = staticContent.pagesContent.contact;
    const contactDetails = pickSection(contactSections, "details", {}, preview) || {};
    const contactPage = {
      meta: {
        title: contactEntry?.page?.metaTitle || staticContact.meta.title,
        description: contactEntry?.page?.metaDescription || staticContact.meta.description,
      },
      hero: pickSection(contactSections, "hero", staticContact.hero, preview),
      bookingForm: pickSection(contactSections, "bookingForm", staticContact.bookingForm, preview),
      branches: branchesContent,
      phoneLines: contactDetails.phoneLines || staticContact.phoneLines,
      whatsappDisplay: contactDetails.whatsappDisplay || clinicContact.whatsappDisplay,
      whatsappUrl: contactDetails.whatsappUrl || clinicContact.whatsappUrl,
      email: contactDetails.email || clinicContact.email,
      hours: contactDetails.hours || clinicContact.hours,
    };

    const treatmentsHubEntry = pagesMap.get("treatments-hub");
    const thSections = treatmentsHubEntry?.sections || new Map();
    const staticTh = staticContent.pagesContent.treatmentsHub;
    const treatmentsHub = {
      meta: {
        title: treatmentsHubEntry?.page?.metaTitle || staticTh.meta.title,
        description: treatmentsHubEntry?.page?.metaDescription || staticTh.meta.description,
      },
      hero: pickSection(thSections, "hero", staticTh.hero, preview),
      guarantee: pickSection(thSections, "guarantee", staticTh.guarantee, preview),
    };

    const blogsHubEntry = pagesMap.get("blogs-hub");
    const bhSections = blogsHubEntry?.sections || new Map();
    const staticBh = staticContent.pagesContent.blogsHub;
    const blogsHub = {
      meta: {
        title: blogsHubEntry?.page?.metaTitle || staticBh.meta.title,
        description: blogsHubEntry?.page?.metaDescription || staticBh.meta.description,
      },
      hero: pickSection(bhSections, "hero", staticBh.hero, preview),
    };

    const privacyEntry = pagesMap.get("privacy-policy");
    const privacyPolicy =
      pickSection(privacyEntry?.sections || new Map(), "legal", staticContent.pagesContent.privacyPolicy, preview) ||
      staticContent.pagesContent.privacyPolicy;

    const termsEntry = pagesMap.get("terms-of-service");
    const termsOfService =
      pickSection(termsEntry?.sections || new Map(), "legal", staticContent.pagesContent.termsOfService, preview) ||
      staticContent.pagesContent.termsOfService;

    const pagesContent = {
      home: homePage,
      about: aboutPage,
      contact: contactPage,
      treatmentsHub,
      blogsHub,
      privacyPolicy,
      termsOfService,
    };

    const whyChooseUsList = homePage.whyChooseUs?.items || staticContent.whyChooseUsList;
    const threeStepProcess = homePage.technologyShowcase?.techSteps || staticContent.threeStepProcess;
    const quizQuestions = homePage.skinQuiz?.questions || staticContent.quizQuestions;
    const quizPrescriptions = homePage.skinQuiz?.prescriptions || staticContent.quizPrescriptions;

    const clinicInfo = {
      name: siteMeta.name,
      tagline: siteMeta.tagline,
      taglineAlt: siteMeta.taglineAlt,
      doctor: doctorProfile,
      whyChooseUs: homePage.whyChooseUs,
      contact: clinicContact,
      testimonials: homePage.testimonials,
      exclusiveTreatment: homePage.technologyShowcase?.exclusiveTreatment,
      techSteps: threeStepProcess,
      beforeAfter: homePage.beforeAfter,
      patientGallery: patientGalleryPhotos,
    };

    return {
      siteMeta,
      clinicContact,
      doctorProfile,
      treatmentCategories,
      allTreatments,
      whyChooseUsList,
      threeStepProcess,
      beforeAfterCases,
      patientGalleryPhotos,
      testimonialsList,
      allFaqs,
      quizQuestions,
      quizPrescriptions,
      allBlogs,
      siteNavigation,
      pagesContent,
      clinicInfo,
      bookingContent,
      messagesContent,
      seoContent,
      commonContent,
      footerContent,
      branchesContent,
      isPreview: preview,
    };
  } catch (err) {
    console.error("CMS DB load failed, falling back to static /content/*.json:", err?.message);
    return {
      ...staticContent,
      isPreview: preview,
    };
  }
}

const getCachedPublishedBundle = unstable_cache(
  () => fetchSiteBundleFromDb(false),
  ["trulyderma-cms-published-bundle"],
  { tags: [CMS_CACHE_TAG], revalidate: 300 }
);

/**
 * Primary CMS bundle getter for Server Components and API Routes.
 * Automatically checks Next.js draftMode() for admin preview sessions.
 */
export async function getSiteBundle(options = {}) {
  let preview = Boolean(options.preview);
  if (!preview) {
    try {
      preview = draftMode().isEnabled;
    } catch {
      preview = false;
    }
  }
  if (preview) {
    return fetchSiteBundleFromDb(true);
  }
  return getCachedPublishedBundle();
}
