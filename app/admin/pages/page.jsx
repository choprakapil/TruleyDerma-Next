"use client";

import { useEffect, useState } from "react";
import {
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  Save,
  Send,
  RotateCcw,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import SmartFieldEditor from "../../../components/admin/SmartFieldEditor";

export default function AdminPagesBuilderPage() {
  const [pages, setPages] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState("home");
  const [selectedSectionKey, setSelectedSectionKey] = useState("");
  const [draftValue, setDraftValue] = useState({});
  const [pageMeta, setPageMeta] = useState({ title: "", metaTitle: "", metaDescription: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const loadPages = async (keepSelection = true) => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/cms/pages");
      const json = await res.json();
      if (json.success) {
        const list = json.data || [];
        setPages(list);
        const page = list.find((p) => p.slug === selectedSlug) || list[0];
        if (page) {
          if (!keepSelection) setSelectedSlug(page.slug);
          setPageMeta({
            title: page.title || "",
            metaTitle: page.metaTitle || "",
            metaDescription: page.metaDescription || "",
          });
          const sec =
            page.sections?.find((s) => s.sectionKey === selectedSectionKey) || page.sections?.[0];
          if (sec) {
            setSelectedSectionKey(sec.sectionKey);
            setDraftValue(sec.draftContent || sec.content || {});
          }
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPages(false);
  }, []);

  const currentPage = pages.find((p) => p.slug === selectedSlug);
  const currentSection = currentPage?.sections?.find((s) => s.sectionKey === selectedSectionKey);

  const selectPage = (slug) => {
    setSelectedSlug(slug);
    const page = pages.find((p) => p.slug === slug);
    if (page) {
      setPageMeta({
        title: page.title || "",
        metaTitle: page.metaTitle || "",
        metaDescription: page.metaDescription || "",
      });
      const sec = page.sections?.[0];
      if (sec) {
        setSelectedSectionKey(sec.sectionKey);
        setDraftValue(sec.draftContent || sec.content || {});
      } else {
        setSelectedSectionKey("");
        setDraftValue({});
      }
    }
  };

  const selectSection = (sec) => {
    setSelectedSectionKey(sec.sectionKey);
    setDraftValue(sec.draftContent || sec.content || {});
  };

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const handleSectionAction = async (action, extra = {}) => {
    if (!currentPage || !currentSection) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/cms/pages/${currentPage.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          sectionId: currentSection.id,
          content: draftValue,
          ...extra,
        }),
      });
      const json = await res.json();
      if (json.success) {
        await loadPages(true);
        flash(
          action === "save_draft"
            ? "Draft saved! Use Preview Site to inspect."
            : action === "discard_draft"
            ? "Draft discarded."
            : "Published live!"
        );
      } else {
        flash(json.error?.message || "Update failed.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMeta = async () => {
    if (!currentPage) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/cms/pages/${currentPage.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_page_meta", ...pageMeta }),
      });
      const json = await res.json();
      if (json.success) {
        await loadPages(true);
        flash("Page SEO metadata published!");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleMoveSection = async (idx, dir) => {
    const sections = currentPage?.sections || [];
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const reordered = [...sections];
    [reordered[idx], reordered[target]] = [reordered[target], reordered[idx]];
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/cms/pages/${currentPage.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reorder_sections",
          orderedIds: reordered.map((s) => s.id),
        }),
      });
      if ((await res.json()).success) {
        await loadPages(true);
        flash("Section order updated live!");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisible = async (sec) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/cms/pages/${currentPage.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_visibility",
          sectionId: sec.id,
          isVisible: !sec.isVisible,
        }),
      });
      if ((await res.json()).success) {
        await loadPages(true);
        flash(`Section ${!sec.isVisible ? "shown" : "hidden"} live.`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = async () => {
    await fetch("/api/v1/admin/cms/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enable: true }),
    });
    const pathMap = {
      home: "/",
      about: "/about-us",
      contact: "/contact",
      "treatments-hub": "/treatments",
      "blogs-hub": "/blogs",
      "privacy-policy": "/privacy-policy",
      "terms-of-service": "/terms-of-service",
    };
    window.open(pathMap[selectedSlug] || "/", "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-charcoal-900">Pages & Section Builder</h1>
          <p className="text-xs text-slate-600">
            Select any website page, reorder or toggle sections, edit content & SEO, preview drafts, and publish live.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {notice && (
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {notice}
            </span>
          )}
          <button
            type="button"
            onClick={handlePreview}
            className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Preview Page</span>
          </button>
        </div>
      </div>

      {/* Page Tabs */}
      <div className="flex flex-wrap gap-2">
        {pages.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => selectPage(p.slug)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all border ${
              selectedSlug === p.slug
                ? "bg-[#C98294] text-white border-[#C98294] shadow-sm"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {p.title}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading pages...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Section List + Page SEO */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Page Sections ({currentPage?.sections?.length || 0})
              </div>
              {(currentPage?.sections || []).map((sec, idx) => {
                const active = sec.sectionKey === selectedSectionKey;
                const hasDraft = Boolean(sec.draftContent);
                return (
                  <div
                    key={sec.id}
                    className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                      active ? "border-[#C98294] bg-rose-50/50" : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectSection(sec)}
                      className="text-left flex-1 min-w-0"
                    >
                      <div className="text-xs font-bold text-charcoal-900 truncate flex items-center gap-1.5">
                        <span>{sec.label}</span>
                        {hasDraft && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] uppercase">
                            Draft
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">{sec.sectionKey}</div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title={sec.isVisible ? "Hide section" : "Show section"}
                        onClick={() => handleToggleVisible(sec)}
                        className={`p-1.5 rounded-lg border text-xs ${
                          sec.isVisible
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-slate-100 text-slate-400"
                        }`}
                      >
                        {sec.isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSection(idx, -1)}
                        disabled={idx === 0 || saving}
                        className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSection(idx, 1)}
                        disabled={idx === (currentPage?.sections?.length || 1) - 1 || saving}
                        className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Page SEO */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Page SEO Metadata</div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600">Meta Title</label>
                <input
                  type="text"
                  value={pageMeta.metaTitle}
                  onChange={(e) => setPageMeta({ ...pageMeta, metaTitle: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600">Meta Description</label>
                <textarea
                  rows={3}
                  value={pageMeta.metaDescription}
                  onChange={(e) => setPageMeta({ ...pageMeta, metaDescription: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveMeta}
                disabled={saving}
                className="w-full py-2 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 text-white text-xs font-semibold"
              >
                Save Page SEO
              </button>
            </div>
          </div>

          {/* Right: Section Editor */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            {currentSection ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-charcoal-900">
                      {currentSection.label}
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Key: <code className="bg-slate-100 px-1.5 py-0.5 rounded">{currentSection.sectionKey}</code>
                      {currentSection.draftContent && (
                        <span className="ml-2 text-amber-700 font-semibold">• Viewing Unpublished Draft</span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {currentSection.draftContent && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSectionAction("discard_draft")}
                        className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Discard Draft</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSectionAction("save_draft")}
                      className="px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Draft</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSectionAction("publish")}
                      className="px-4 py-2 rounded-xl bg-[#C98294] hover:bg-[#B56F81] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{saving ? "Saving..." : "Publish Live"}</span>
                    </button>
                  </div>
                </div>

                <SmartFieldEditor
                  key={currentSection.id + (currentSection.draftContent ? "_d" : "_p")}
                  value={draftValue}
                  onChange={setDraftValue}
                />
              </>
            ) : (
              <p className="text-xs text-slate-500">Select a section to edit.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
