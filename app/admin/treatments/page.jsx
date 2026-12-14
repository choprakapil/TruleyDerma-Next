"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Save, Send, RotateCcw, Image as ImageIcon, CheckCircle2, ExternalLink } from "lucide-react";
import MediaPickerModal from "../../../components/admin/MediaPickerModal";
import SmartFieldEditor from "../../../components/admin/SmartFieldEditor";

const EMPTY_TREATMENT = {
  slug: "",
  name: "",
  categoryKey: "skin",
  categoryName: "Skin Treatments",
  plainHeadline: "",
  tagline: "",
  badge: "",
  description: "",
  heroImage: "/images/treatments/hydra-facial.png",
  sessionDuration: "45 - 60 Minutes",
  downtime: "Zero Downtime",
  suitableFor: ["All Skin Types"],
  highlights: [""],
  procedureSteps: [{ title: "Consultation & Assessment", description: "" }],
  preCareTips: [""],
  postCareTips: [""],
  metaTitle: "",
  metaDescription: "",
  isFeatured: false,
  status: "PUBLISHED",
};

export default function AdminTreatmentsPage() {
  const [treatments, setTreatments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(EMPTY_TREATMENT);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const loadAll = async (preserveId = null) => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/cms/treatments");
      const json = await res.json();
      if (json.success) {
        const list = json.data?.treatments || [];
        setTreatments(list);
        setCategories(json.data?.categories || []);
        const pick = list.find((t) => t.id === (preserveId || selectedId)) || list[0];
        if (pick) {
          setSelectedId(pick.id);
          setForm({ ...EMPTY_TREATMENT, ...(pick.draftData || pick) });
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const selectItem = (t) => {
    setSelectedId(t.id);
    setForm({ ...EMPTY_TREATMENT, ...(t.draftData || t) });
  };

  const handleNew = () => {
    setSelectedId("NEW");
    setForm({ ...EMPTY_TREATMENT });
  };

  const handleSave = async (mode = "publish") => {
    setSaving(true);
    try {
      if (selectedId === "NEW") {
        const res = await fetch("/api/v1/admin/cms/treatments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...form, status: mode === "draft" ? "DRAFT" : "PUBLISHED" }),
        });
        const json = await res.json();
        if (json.success) {
          await loadAll(json.data.id);
          flash("New treatment created!");
        } else {
          flash(json.error?.message || "Create failed");
        }
      } else {
        const res = await fetch(`/api/v1/admin/cms/treatments/${selectedId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, payload: form }),
        });
        const json = await res.json();
        if (json.success) {
          await loadAll(selectedId);
          flash(mode === "draft" ? "Draft saved!" : mode === "discard_draft" ? "Draft discarded." : "Treatment published live!");
        } else {
          flash(json.error?.message || "Update failed");
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedId || selectedId === "NEW") return;
    if (!confirm(`Delete treatment "${form.name}"?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/cms/treatments/${selectedId}`, { method: "DELETE" });
      if ((await res.json()).success) {
        setSelectedId(null);
        await loadAll();
        flash("Treatment deleted.");
      }
    } finally {
      setSaving(false);
    }
  };

  const currentRecord = treatments.find((t) => t.id === selectedId);

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-charcoal-900">Treatments Management</h1>
          <p className="text-xs text-slate-600">
            Create or edit treatments, steps, pre/post care, images & SEO.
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
            onClick={handleNew}
            className="px-4 py-2 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Treatment</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading treatments...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-2 max-h-[75vh] overflow-y-auto">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              All Treatments ({treatments.length})
            </div>
            {treatments.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectItem(t)}
                className={`w-full text-left p-3 rounded-xl border transition-all flex items-center gap-3 ${
                  selectedId === t.id ? "border-[#C98294] bg-rose-50/50" : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                {t.heroImage && (
                  <img src={t.heroImage} alt={t.name} className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-charcoal-900 truncate">{t.name}</div>
                  <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                    <span>{t.categoryKey}</span>
                    {t.draftData && <span className="px-1 bg-amber-100 text-amber-800 rounded">Draft</span>}
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <h2 className="font-serif text-xl font-bold text-charcoal-900">
                {selectedId === "NEW" ? "New Treatment" : form.name || "Edit Treatment"}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {form.slug && selectedId !== "NEW" && (
                  <a
                    href={`/treatments/${form.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View</span>
                  </a>
                )}
                {selectedId !== "NEW" && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDelete}
                    className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                    title="Delete treatment"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                {currentRecord?.draftData && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave("discard_draft")}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Discard</span>
                  </button>
                )}
                {selectedId !== "NEW" && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave("draft")}
                    className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Draft</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave("publish")}
                  className="px-4 py-2 rounded-xl bg-[#C98294] hover:bg-[#B56F81] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{saving ? "Saving..." : "Publish Live"}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Treatment Name</label>
                <input
                  type="text"
                  value={form.name || ""}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase">URL Slug</label>
                <input
                  type="text"
                  value={form.slug || ""}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="e.g. hydra-facial"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Category</label>
                <select
                  value={form.categoryKey || "skin"}
                  onChange={(e) => {
                    const cat = categories.find((c) => c.slug === e.target.value);
                    setForm({ ...form, categoryKey: e.target.value, categoryName: cat?.title || e.target.value });
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>{c.title}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Badge</label>
                <input
                  type="text"
                  value={form.badge || ""}
                  onChange={(e) => setForm({ ...form, badge: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Session Duration</label>
                <input
                  type="text"
                  value={form.sessionDuration || ""}
                  onChange={(e) => setForm({ ...form, sessionDuration: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Downtime</label>
                <input
                  type="text"
                  value={form.downtime || ""}
                  onChange={(e) => setForm({ ...form, downtime: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 uppercase">Hero Image</label>
              <div className="flex items-center gap-2">
                {form.heroImage && (
                  <img src={form.heroImage} alt="Hero" className="w-12 h-12 rounded-xl object-cover border border-slate-200" />
                )}
                <input
                  type="text"
                  value={form.heroImage || ""}
                  onChange={(e) => setForm({ ...form, heroImage: e.target.value })}
                  className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="px-3 py-2 rounded-xl bg-rose-50 text-[#C98294] border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Pick Image</span>
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 uppercase">Tagline</label>
              <input
                type="text"
                value={form.tagline || ""}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 uppercase">Full Description</label>
              <textarea
                rows={4}
                value={form.description || ""}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>

            <SmartFieldEditor
              value={{
                plainHeadline: form.plainHeadline || "",
                suitableFor: form.suitableFor || [],
                highlights: form.highlights || [],
                procedureSteps: form.procedureSteps || [],
                preCareTips: form.preCareTips || [],
                postCareTips: form.postCareTips || [],
                metaTitle: form.metaTitle || "",
                metaDescription: form.metaDescription || "",
                isFeatured: Boolean(form.isFeatured),
                sortOrder: Number(form.sortOrder || 0),
              }}
              onChange={(extra) => setForm({ ...form, ...extra })}
            />
          </div>
        </div>
      )}

      <MediaPickerModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(url) => setForm({ ...form, heroImage: url })}
        defaultCategory="TREATMENTS"
      />
    </div>
  );
}
