"use client";

import { useEffect, useState } from "react";
import { X, Upload, Search, Check, Image as ImageIcon, Loader2 } from "lucide-react";

export default function MediaPickerModal({ isOpen, onClose, onSelect, defaultCategory = "ALL" }) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState(defaultCategory);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const fetchAssets = async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (category && category !== "ALL") params.set("category", category);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/v1/admin/cms/media?${params.toString()}`);
      const json = await res.json();
      if (json.success) setAssets(json.data || []);
      else setError(json.error?.message || "Failed to load media");
    } catch {
      setError("Network error loading media library.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) fetchAssets();
  }, [isOpen, category]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", category === "ALL" ? "GENERAL" : category);
      const res = await fetch("/api/v1/admin/cms/media", { method: "POST", body: fd });
      const json = await res.json();
      if (json.success && json.data) {
        setAssets((prev) => [json.data, ...prev]);
        onSelect?.(json.data.url);
        onClose?.();
      } else {
        setError(json.error?.message || "Upload failed");
      }
    } catch {
      setError("Failed to upload image.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[#C98294]" />
            <h3 className="font-serif text-lg font-bold text-charcoal-900">Select or Upload Image</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex flex-wrap items-center gap-3 justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {["ALL", "TREATMENTS", "BEFORE_AFTER", "DOCTORS", "GENERAL"].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  category === cat
                    ? "bg-[#C98294] text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchAssets()}
                placeholder="Search image..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#C98294]"
              />
            </div>

            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-charcoal-900 hover:bg-charcoal-800 text-white text-xs font-semibold">
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{uploading ? "Uploading..." : "Upload New"}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleUpload} disabled={uploading} />
            </label>
          </div>
        </div>

        {error && (
          <div className="mx-5 mt-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="p-5 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Loading media assets...</div>
          ) : assets.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">No images found. Upload one above.</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {assets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    onSelect?.(asset.url);
                    onClose?.();
                  }}
                  className="group relative rounded-xl border border-slate-200 overflow-hidden bg-slate-50 hover:border-[#C98294] hover:shadow-md transition-all text-left"
                >
                  <div className="aspect-square bg-slate-100 overflow-hidden">
                    <img src={asset.url} alt={asset.altText || asset.filename} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-2 bg-white">
                    <p className="text-[11px] font-medium text-charcoal-900 truncate">{asset.filename}</p>
                    <p className="text-[10px] text-slate-400 truncate">{asset.category}</p>
                  </div>
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-[#C98294] text-white p-1 rounded-full shadow">
                    <Check className="w-3 h-3" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
