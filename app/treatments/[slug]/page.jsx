import { notFound } from "next/navigation";
import { getSiteBundle } from "../../../lib/cms";
import TreatmentDetailClient from "../../../components/treatment/TreatmentDetailClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { allTreatments } = await getSiteBundle();
  const treatment = allTreatments.find((t) => t.slug === params.slug);

  if (!treatment) {
    return {
      title: "Treatment Not Found | Truly Derma",
    };
  }

  return {
    title: treatment.metaTitle || `${treatment.name} in Delhi | Truly Derma Clinic`,
    description:
      treatment.metaDescription ||
      `${treatment.name}: ${treatment.tagline}. Performed by Dr. Megha Aggarwal at Truly Derma (Pitampura & Rajouri Garden, New Delhi).`,
    openGraph: {
      title: `${treatment.name} | Truly Derma Clinic`,
      description: treatment.description,
      images: [treatment.heroImage],
    },
  };
}

export default async function TreatmentPage({ params }) {
  const { allTreatments } = await getSiteBundle();
  const treatment = allTreatments.find((t) => t.slug === params.slug);

  if (!treatment) {
    notFound();
  }

  const relatedTreatments = allTreatments
    .filter((t) => t.slug !== treatment.slug)
    .slice(0, 3);

  return (
    <TreatmentDetailClient
      treatment={treatment}
      relatedTreatments={relatedTreatments}
    />
  );
}
