import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import SmoothScrollProvider from "../components/providers/SmoothScroll";
import { BookingProvider } from "../components/providers/BookingContext";
import { SiteContentProvider } from "../components/providers/SiteContentProvider";
import PublicShell from "../components/layout/PublicShell";
import PreviewBanner from "../components/ui/PreviewBanner";
import { getSiteBundle } from "../lib/cms";

export const dynamic = "force-dynamic";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export async function generateMetadata() {
  const { siteMeta } = await getSiteBundle();
  return {
    metadataBase: new URL(siteMeta.domain || "https://trulyderma.com"),
    title: siteMeta.title || siteMeta.defaultTitle,
    description: siteMeta.description || siteMeta.defaultDescription,
    keywords: siteMeta.keywords,
    openGraph: {
      title: siteMeta.title || siteMeta.defaultTitle,
      description: siteMeta.description || siteMeta.defaultDescription,
      url: siteMeta.domain || "https://trulyderma.com",
      siteName: siteMeta.brandName || siteMeta.name,
      locale: "en_IN",
      type: "website",
      images: ["/logo.png"],
    },
    icons: {
      icon: [
        { url: "/favicon.png", type: "image/png" },
        { url: "/favicon.ico" },
      ],
      shortcut: "/favicon.png",
      apple: "/favicon.png",
    },
  };
}

export default async function RootLayout({ children }) {
  const bundle = await getSiteBundle();
  const { clinicContact, doctorProfile, siteMeta, isPreview } = bundle;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": ["MedicalBusiness", "DermatologyClinic"],
    name: siteMeta.brandName || siteMeta.name,
    image: `${siteMeta.domain || "https://trulyderma.com"}/logo.png`,
    description: siteMeta.tagline,
    telephone: clinicContact.phoneClean,
    email: clinicContact.email,
    address: (clinicContact.branches || []).map((b) => ({
      "@type": "PostalAddress",
      streetAddress: (b.address || "").split(",")[0],
      addressLocality: b.city,
      addressRegion: "New Delhi",
      postalCode: b.pincode || "110034",
      addressCountry: "IN",
    })),
    founder: {
      "@type": "Physician",
      name: doctorProfile.name,
      jobTitle: doctorProfile.role,
      description:
        doctorProfile.degrees ||
        (Array.isArray(doctorProfile.qualifications)
          ? doctorProfile.qualifications.join(", ")
          : doctorProfile.qualifications || ""),
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        opens: "10:30",
        closes: "20:00",
      },
    ],
    priceRange: "$$",
  };

  return (
    <html lang="en" className={`${playfair.variable} ${jakarta.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="font-sans bg-cream-50 text-charcoal-900 min-h-screen flex flex-col antialiased selection:bg-blush-100 selection:text-blush-600">
        <SiteContentProvider initialContent={bundle}>
          <SmoothScrollProvider>
            <BookingProvider>
              <PublicShell>{children}</PublicShell>
              <PreviewBanner isPreview={isPreview} />
            </BookingProvider>
          </SmoothScrollProvider>
        </SiteContentProvider>
      </body>
    </html>
  );
}
