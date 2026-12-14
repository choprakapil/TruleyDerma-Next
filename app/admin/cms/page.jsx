"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Layers,
  Stethoscope,
  FileEdit,
  Image as ImageIcon,
  Settings,
  Sparkles,
  Eye,
  EyeOff,
  ExternalLink,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

export default function AdminCmsOverviewPage() {
  const [stats, setStats] = useState(null);
  const [previewEnabled, setPreviewEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ovRes, pvRes] = await Promise.all([
        fetch("/api/v1/admin/cms/overview"),
        fetch("/api/v1/admin/cms/preview"),
      ]);
      const ovJson = await ovRes.json();
      const pvJson = await pvRes.json();
      if (ovJson.success) setStats(ovJson.data);
      if (pvJson.success) setPreviewEnabled(Boolean(pvJson.data?.previewEnabled));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const togglePreview = async () => {
    const next = !previewEnabled;
    const res = await fetch("/api/v1/admin/cms/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enable: next }),
    });
    const json = await res.json();
    if (json.success) setPreviewEnabled(Boolean(json.data?.previewEnabled));
  };

  const modules = [
    {
      title: "Pages & Section Builder",
      desc: "Reorder, show/hide, edit headlines, slides, FAQs, legal text & SEO across Homepage, About, Contact & Hubs.",
      href: "/admin/pages",
      icon: Layers,
      count: stats ? `${stats.pagesCount} pages • ${stats.sectionsCount} sections` : "Loading...",
    },
    {
      title: "Treatments & Categories",
      desc: "Add or update skin, hair, laser & fat-loss procedures, steps, pre/post care, images & SEO.",
      href: "/admin/treatments",
      icon: Stethoscope,
      count: stats ? `${stats.treatmentsCount} treatments • ${stats.categoriesCount} categories` : "Loading...",
    },
    {
      title: "Blogs & Clinical Guides",
      desc: "Write articles with structured headings, reading time, featured photos & draft previews.",
      href: "/admin/blogs",
      icon: FileEdit,
      count: stats ? `${stats.blogsCount} published articles` : "Loading...",
    },
    {
      title: "Clinic, Proof & Navigation",
      desc: "Manage Doctor profile, Branches (Pitampura & Rajouri Garden), Testimonials, Before/After cases, FAQs & Menus.",
      href: "/admin/collections",
      icon: Sparkles,
      count: stats
        ? `${stats.testimonialsCount} reviews • ${stats.casesCount} cases • ${stats.branchesCount} branches`
        : "Loading...",
    },
    {
      title: "Central Media Library",
      desc: "Upload WebP-optimized images, manage alt text, and reuse photos across any page or treatment.",
      href: "/admin/media",
      icon: ImageIcon,
      count: stats ? `${stats.mediaCount} images` : "Loading...",
    },
    {
      title: "Global Site Settings",
      desc: "Update clinic phone lines, WhatsApp, opening hours, booking time slots, footer disclaimer & SEO defaults.",
      href: "/admin/settings",
      icon: Settings,
      count: stats ? `${stats.settingsCount} setting groups` : "Loading...",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-[#C98294] text-[11px] font-bold uppercase tracking-wider border border-rose-200 mb-2">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Database-Driven Website CMS</span>
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-charcoal-900">
            TrulyDerma Content Studio
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Edit any page, treatment, blog, clinic branch, or global setting. Save drafts, preview live, and publish instantly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={togglePreview}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 border transition-all ${
              previewEnabled
                ? "bg-amber-500 text-charcoal-950 border-amber-500"
                : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
            }`}
          >
            {previewEnabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>{previewEnabled ? "Draft Preview: ON" : "Enable Draft Preview"}</span>
          </button>

          <Link
            href="/"
            target="_blank"
            className="px-4 py-2.5 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 text-white text-xs font-bold inline-flex items-center gap-2"
          >
            <span>Open Website</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {stats && stats.pendingDrafts > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs text-amber-900">
          <span>
            You currently have <strong>{stats.pendingDrafts}</strong> item(s) with unpublished draft changes. Enable Draft Preview to inspect them on the site before publishing.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {modules.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.href}
              href={mod.href}
              className="group bg-white rounded-2xl border border-slate-200 p-5 hover:border-[#C98294] hover:shadow-lg transition-all flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 text-[#C98294] flex items-center justify-center border border-rose-100">
                    <Icon className="w-5 h-5" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#C98294] group-hover:translate-x-1 transition-all" />
                </div>
                <h2 className="font-serif text-lg font-bold text-charcoal-900 group-hover:text-[#C98294] transition-colors">
                  {mod.title}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">{mod.desc}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 text-[11px] font-semibold text-slate-500">
                {loading ? "Loading..." : mod.count}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
