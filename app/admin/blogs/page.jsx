"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Save, Send, RotateCcw, Image as ImageIcon, CheckCircle2, ExternalLink } from "lucide-react";
import MediaPickerModal from "../../../components/admin/MediaPickerModal";

const EMPTY_BLOG = {
  slug: "",
  title: "",
  category: "Skin Care",
  dateLabel: "",
  readTime: "4 min read",
  author: "Dr. Megha Aggarwal",
  authorTitle: "Founder, Truly Derma",
  image: "/images/treatments/hydra-facial.png",
  excerpt: "",
  content: [{ type: "paragraph", text: "" }],
  metaTitle: "",
  metaDescription: "",
  status: "PUBLISHED",
};

export default function AdminBlogsPage() {
  const [blogs, setBlogs] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(EMPTY_BLOG);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const loadBlogs = async (preserveId = null) => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/cms/blogs");
      const json = await res.json();
      if (json.success) {
        const list = json.data || [];
        setBlogs(list);
        const pick = list.find((b) => b.id === (preserveId || selectedId)) || list[0];
        if (pick) {
          setSelectedId(pick.id);
          setForm({ ...EMPTY_BLOG, ...(pick.draftData || pick) });
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBlogs();
  }, []);

  const handleNew = () => {
    setSelectedId("NEW");
    setForm({
      ...EMPTY_BLOG,
      dateLabel: new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    });
  };

  const handleSave = async (mode = "publish") => {
    setSaving(true);
    try {
      if (selectedId === "NEW") {
        const res = await fetch("/api/v1/admin/cms/blogs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...form, status: mode === "draft" ? "DRAFT" : "PUBLISHED" }),
        });
        const json = await res.json();
        if (json.success) {
          await loadBlogs(json.data.id);
          flash("Blog article created!");
        } else {
          flash(json.error?.message || "Create failed");
        }
      } else {
        const res = await fetch(`/api/v1/admin/cms/blogs/${selectedId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, payload: form }),
        });
        const json = await res.json();
        if (json.success) {
          await loadBlogs(selectedId);
          flash(mode === "draft" ? "Draft saved!" : mode === "discard_draft" ? "Draft discarded." : "Blog published live!");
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
    if (!confirm(`Delete blog "${form.title}"?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/cms/blogs/${selectedId}`, { method: "DELETE" });
      if ((await res.json()).success) {
        setSelectedId(null);
        await loadBlogs();
        flash("Blog deleted.");
      }
    } finally {
      setSaving(false);
    }
  };

  const updateBlock = (idx, field, val) => {
    const next = [...(form.content || [])];
    next[idx] = { ...next[idx], [field]: val };
    setForm({ ...form, content: next });
  };

  const currentRecord = blogs.find((b) => b.id === selectedId);

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-charcoal-900">Blogs & Articles CMS</h1>
          <p className="text-xs text-slate-600">Write, edit, and publish dermatology articles and guides.</p>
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
            <span>New Article</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading blogs...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Articles ({blogs.length})
            </div>
            {blogs.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setSelectedId(b.id);
                  setForm({ ...EMPTY_BLOG, ...(b.draftData || b) });
                }}
                className={`w-full text-left p-3 rounded-xl border transition-all ${
                  selectedId === b.id ? "border-[#C98294] bg-rose-50/50" : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="text-xs font-bold text-charcoal-900 line-clamp-2">{b.title}</div>
                <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-2">
                  <span>{b.category}</span>
                  <span>• {b.dateLabel}</span>
                  {b.draftData && <span className="px-1 bg-amber-100 text-amber-800 rounded">Draft</span>}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <h2 className="font-serif text-xl font-bold text-charcoal-900">
                {selectedId === "NEW" ? "New Article" : "Edit Article"}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {form.slug && selectedId !== "NEW" && (
                  <a
                    href={`/blogs/${form.slug}`}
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
              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Title</label>
                <input
                  type="text"
                  value={form.title || ""}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Slug</label>
                <input
                  type="text"
                  value={form.slug || ""}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Category</label>
                <input
                  type="text"
                  value={form.category || ""}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Publish Date Label</label>
                <input
                  type="text"
                  value={form.dateLabel || ""}
                  onChange={(e) => setForm({ ...form, dateLabel: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 uppercase">Read Time</label>
                <input
                  type="text"
                  value={form.readTime || ""}
                  onChange={(e) => setForm({ ...form, readTime: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 uppercase">Featured Image</label>
              <div className="flex items-center gap-2">
                {form.image && <img src={form.image} alt="Featured" className="w-12 h-12 rounded-xl object-cover border" />}
                <input
                  type="text"
                  value={form.image || ""}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="px-3 py-2 rounded-xl bg-rose-50 text-[#C98294] border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Pick</span>
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 uppercase">Excerpt / Summary</label>
              <textarea
                rows={3}
                value={form.excerpt || ""}
                onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>

            {/* Structured Blocks */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-charcoal-900 uppercase tracking-wider">
                  Article Content Blocks ({form.content?.length || 0})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setForm({ ...form, content: [...(form.content || []), { type: "paragraph", text: "" }] })
                  }
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Block</span>
                </button>
              </div>

              {(form.content || []).map((block, idx) => (
                <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={block.type || "paragraph"}
                      onChange={(e) => updateBlock(idx, "type", e.target.value)}
                      className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white font-semibold"
                    >
                      <option value="paragraph">Paragraph</option>
                      <option value="heading">Heading (H2)</option>
                      <option value="subheading">Subheading (H3)</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, content: form.content.filter((_, i) => i !== idx) })
                      }
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={block.type === "paragraph" ? 3 : 1}
                    value={block.text || ""}
                    onChange={(e) => updateBlock(idx, "text", e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <MediaPickerModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(url) => setForm({ ...form, image: url })}
      />
    </div>
  );
}
