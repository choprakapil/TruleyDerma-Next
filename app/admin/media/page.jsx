"use client";

import { useEffect, useState } from "react";
import { Upload, Search, Trash2, Copy, Check, Loader2, Image as ImageIcon } from "lucide-react";

export default function AdminMediaPage() {
  const [assets, setAssets] = useState([]);
  const [category, setCategory] = useState("ALL");
  const [uploadCategory, setUploadCategory] = useState("GENERAL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [error, setError] = useState("");

  const loadAssets = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== "ALL") params.set("category", category);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/v1/admin/cms/media?${params.toString()}`);
      const json = await res.json();
      if (json.success) setAssets(json.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssets();
  }, [category]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", uploadCategory);
      const res = await fetch("/api/v1/admin/cms/media", { method: "POST", body: fd });
      const json = await res.json();
      if (json.success) {
        await loadAssets();
      } else {
        setError(json.error?.message || "Upload failed");
      }
    } catch {
      setError("Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDelete = async (asset) => {
    if (!confirm(`Delete media "${asset.filename}"?`)) return;
    const res = await fetch(`/api/v1/admin/cms/media?id=${asset.id}`, { method: "DELETE" });
    if ((await res.json()).success) {
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
    }
  };

  const handleCopy = (asset) => {
    navigator.clipboard.writeText(asset.url);
    setCopiedId(asset.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-charcoal-900">Central Media Library</h1>
          <p className="text-xs text-slate-600">
            Upload images (auto-optimized to WebP) and manage photos used across treatments, doctors, sliders & blogs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={uploadCategory}
            onChange={(e) => setUploadCategory(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
          >
            <option value="GENERAL">Category: GENERAL</option>
            <option value="TREATMENTS">Category: TREATMENTS</option>
            <option value="BEFORE_AFTER">Category: BEFORE_AFTER</option>
            <option value="DOCTORS">Category: DOCTORS</option>
          </select>

          <label className="cursor-pointer px-4 py-2 rounded-xl bg-[#C98294] hover:bg-[#B56F81] text-white text-xs font-bold inline-flex items-center gap-1.5">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>{uploading ? "Uploading..." : "Upload Image"}</span>
            <input type="file" accept="image/*" className="hidden" onChange={handleUpload} disabled={uploading} />
          </label>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {["ALL", "TREATMENTS", "BEFORE_AFTER", "DOCTORS", "GENERAL"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                category === cat
                  ? "bg-[#C98294] text-white"
                  : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadAssets()}
            placeholder="Search filename or alt..."
            className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl w-56"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading media...
        </div>
      ) : assets.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500 space-y-2">
          <ImageIcon className="w-8 h-8 text-slate-300 mx-auto" />
          <p>No media assets found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {assets.map((asset) => (
            <div key={asset.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
              <div className="aspect-square bg-slate-100 overflow-hidden">
                <img src={asset.url} alt={asset.altText || asset.filename} className="w-full h-full object-cover" />
              </div>
              <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-bold text-charcoal-900 truncate">{asset.filename}</p>
                  <p className="text-[10px] text-slate-400 truncate">
                    {asset.category} • {Math.round((asset.sizeBytes || 0) / 1024)}KB
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleCopy(asset)}
                    className="text-[11px] font-semibold text-slate-600 hover:text-[#C98294] inline-flex items-center gap-1"
                  >
                    {copiedId === asset.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === asset.id ? "Copied" : "Copy URL"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(asset)}
                    className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
