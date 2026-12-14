import HeroSection from "../components/sections/HeroSection";
import WhyChooseUs from "../components/sections/WhyChooseUs";
import DoctorBio from "../components/sections/DoctorBio";
import PinnedShowcase from "../components/sections/PinnedShowcase";
import BeforeAfterSlider from "../components/sections/BeforeAfterSlider";
import TestimonialsMarquee from "../components/sections/TestimonialsMarquee";
import BlogSection from "../components/sections/BlogSection";
import CTABanner from "../components/sections/CTABanner";
import BrandPhilosophy from "../components/sections/BrandPhilosophy";
import TechnologyShowcase from "../components/sections/TechnologyShowcase";
import SkinQuizWidget from "../components/sections/SkinQuizWidget";
import ButterflyScrollStory from "../components/butterfly/ButterflyScrollStory";
import { getSiteBundle } from "../lib/cms";

export const dynamic = "force-dynamic";

const DEFAULT_ORDER = [
  "hero",
  "whyChooseUs",
  "doctorBio",
  "pinnedShowcase",
  "beforeAfter",
  "testimonials",
  "blogSection",
  "ctaBanner",
];

const SECTION_COMPONENTS = {
  hero: HeroSection,
  brandPhilosophy: BrandPhilosophy,
  whyChooseUs: WhyChooseUs,
  doctorBio: DoctorBio,
  pinnedShowcase: PinnedShowcase,
  technologyShowcase: TechnologyShowcase,
  beforeAfter: BeforeAfterSlider,
  skinQuiz: SkinQuizWidget,
  testimonials: TestimonialsMarquee,
  blogSection: BlogSection,
  ctaBanner: CTABanner,
};

export default async function HomePage() {
  const { pagesContent } = await getSiteBundle();
  const home = pagesContent?.home || {};
  const rawOrder = Array.isArray(home.sectionOrder) && home.sectionOrder.length > 0 ? home.sectionOrder : DEFAULT_ORDER;

  // Render active homepage sections in database sortOrder
  const sectionsToRender = rawOrder.filter((key) => Boolean(SECTION_COMPONENTS[key]) && Boolean(home[key]));

  const finalOrder = sectionsToRender.length > 0 ? sectionsToRender : DEFAULT_ORDER;

  return (
    <>
      {/* 3D Scroll-Driven Butterfly Companion */}
      <ButterflyScrollStory />

      {/* Dynamic Database-Ordered Homepage Sections */}
      {finalOrder.map((key) => {
        const Component = SECTION_COMPONENTS[key];
        return <Component key={key} />;
      })}
    </>
  );
}
