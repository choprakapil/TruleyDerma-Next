import { getSiteBundle } from "../../lib/cms";
import AboutUsClient from "../../components/about/AboutUsClient";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { pagesContent } = await getSiteBundle();
  return {
    title: pagesContent.about?.meta?.title || "About Truly Derma Clinic",
    description: pagesContent.about?.meta?.description || "",
  };
}

export default function AboutUsPage() {
  return <AboutUsClient />;
}
