// Central Content Loader for TrulyDerma
// Reads 100% of website content from structured JSON files in /content/

import siteData from "../content/site.json" with { type: "json" };
import navigationData from "../content/navigation.json" with { type: "json" };
import footerData from "../content/footer.json" with { type: "json" };
import commonData from "../content/common.json" with { type: "json" };
import homeData from "../content/home.json" with { type: "json" };
import aboutData from "../content/about.json" with { type: "json" };
import contactData from "../content/contact.json" with { type: "json" };
import bookingData from "../content/booking.json" with { type: "json" };
import treatmentsData from "../content/treatments.json" with { type: "json" };
import branchesData from "../content/branches.json" with { type: "json" };
import testimonialsData from "../content/testimonials.json" with { type: "json" };
import faqsData from "../content/faqs.json" with { type: "json" };
import blogsData from "../content/blogs.json" with { type: "json" };
import seoData from "../content/seo.json" with { type: "json" };
import messagesData from "../content/messages.json" with { type: "json" };

export const siteMeta = siteData.meta;
export const clinicContact = {
  ...siteData.contact,
  branches: branchesData,
};
export const doctorProfile = siteData.doctor;
export const treatmentCategories = treatmentsData.categories;
export const allTreatments = treatmentsData.treatments;
export const whyChooseUsList = homeData.whyChooseUs.items;
export const threeStepProcess = homeData.technologyShowcase.techSteps;
export const beforeAfterCases = homeData.beforeAfter.cases;
export const patientGalleryPhotos = homeData.patientGallery;
export const testimonialsList = testimonialsData;
export const allFaqs = faqsData;
export const quizQuestions = homeData.skinQuiz.questions;
export const quizPrescriptions = homeData.skinQuiz.prescriptions;
export const allBlogs = blogsData.blogs;
export const siteNavigation = navigationData;

export const pagesContent = {
  home: homeData,
  about: aboutData,
  contact: contactData,
  treatmentsHub: treatmentsData.hub,
  blogsHub: blogsData.hub,
  privacyPolicy: seoData.pages.privacyPolicy,
  termsOfService: seoData.pages.termsOfService,
};

export const clinicInfo = {
  name: siteMeta.name,
  tagline: siteMeta.tagline,
  taglineAlt: siteMeta.taglineAlt,
  doctor: doctorProfile,
  whyChooseUs: homeData.whyChooseUs,
  contact: clinicContact,
  testimonials: homeData.testimonials,
  exclusiveTreatment: homeData.technologyShowcase.exclusiveTreatment,
  techSteps: threeStepProcess,
  beforeAfter: homeData.beforeAfter,
  patientGallery: patientGalleryPhotos,
};

export const bookingContent = bookingData;
export const messagesContent = messagesData;
export const seoContent = seoData;
export const commonContent = commonData;
export const footerContent = footerData;
export const branchesContent = branchesData;

// =============================================================================
// HELPER QUERY FUNCTIONS
// =============================================================================

export function getTreatmentBySlug(slug) {
  if (!slug) return undefined;
  return allTreatments.find((t) => t.slug === slug || t.id === slug);
}

export function getTreatmentsByCategory(categoryKey) {
  if (!categoryKey || categoryKey === "all") return allTreatments;
  return allTreatments.filter(
    (t) =>
      t.categoryKey === categoryKey ||
      (t.category && t.category.toLowerCase().includes(categoryKey.toLowerCase()))
  );
}

export function getRelatedTreatments(currentSlug, limit = 3) {
  return allTreatments.filter((t) => t.slug !== currentSlug).slice(0, limit);
}

export function getBlogBySlug(slug) {
  if (!slug) return undefined;
  return allBlogs.find((b) => b.slug === slug || b.id === slug);
}

export function getRelatedBlogs(currentSlug, limit = 3) {
  return allBlogs.filter((b) => b.slug !== currentSlug).slice(0, limit);
}

export function getPageContent(pageKey) {
  return pagesContent[pageKey];
}

export function getBranchBySlug(branchSlug) {
  return clinicContact.branches.find((b) => b.slug === branchSlug || b.id === branchSlug);
}

export default {
  siteMeta,
  clinicContact,
  doctorProfile,
  whyChooseUsList,
  threeStepProcess,
  beforeAfterCases,
  patientGalleryPhotos,
  testimonialsList,
  allTreatments,
  allBlogs,
  allFaqs,
  siteNavigation,
  pagesContent,
  clinicInfo,
  quizQuestions,
  quizPrescriptions,
  bookingContent,
  messagesContent,
  seoContent,
  commonContent,
  footerContent,
  branchesContent,
  getTreatmentBySlug,
  getTreatmentsByCategory,
  getRelatedTreatments,
  getBlogBySlug,
  getRelatedBlogs,
  getPageContent,
  getBranchBySlug,
};
