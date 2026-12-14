"use client";

import { useEffect, useState } from "react";
import { Save, Send, RotateCcw, CheckCircle2, ExternalLink } from "lucide-react";
import SmartFieldEditor from "../../../components/admin/SmartFieldEditor";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState([]);
  const [selectedKey, setSelectedKey] = useState("site_meta");
  const [formValue, setFormValue] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/cms/settings");
      const json = await res.json();
      if (json.success) {
        const list = json.data?.settings || [];
        setSettings(list);
        const cur = list.find((s) => s.key === selectedKey) || list[0];
        if (cur) {
          setSelectedKey(cur.key);
          setFormValue(cur.draftData || cur.data || {});
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const currentSetting = settings.find((s) => s.key === selectedKey);

  const selectSetting = (s) => {
    setSelectedKey(s.key);
    setFormValue(s.draftData || s.data || {});
  };

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const handleSave = async (mode) => {
    if (!currentSetting) return;
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/cms/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: currentSetting.key, data: formValue, mode }),
      });
      const json = await res.json();
      if (json.success) {
        await loadSettings();
        flash(
          mode === "draft"
            ? "Draft saved! Preview Site to inspect."
            : mode === "discard_draft"
            ? "Draft discarded."
            : "Settings published live!"
        );
      } else {
        flash(json.error?.message || "Save failed");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-charcoal-900">Global Site Settings</h1>
          <p className="text-xs text-slate-600">
            Update clinic branding, phone numbers, WhatsApp, opening hours, booking time slots, messages & SEO defaults.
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
            onClick={async () => {
              await fetch("/api/v1/admin/cms/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ enable: true }),
              });
              window.open("/", "_blank", "noopener,noreferrer");
            }}
            className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Preview Site</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading settings...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-2 h-fit">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Setting Groups
            </div>
            {settings.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => selectSetting(s)}
                className={`w-full text-left p-3 rounded-xl border transition-all ${
                  selectedKey === s.key
                    ? "border-[#C98294] bg-rose-50/50"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="text-xs font-bold text-charcoal-900 flex items-center justify-between">
                  <span>{s.label}</span>
                  {s.draftData && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] uppercase">
                      Draft
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400">{s.key}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            {currentSetting && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-charcoal-900">{currentSetting.label}</h2>
                    <p className="text-[11px] text-slate-500">
                      Key: <code className="bg-slate-100 px-1.5 py-0.5 rounded">{currentSetting.key}</code>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {currentSetting.draftData && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSave("discard_draft")}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Discard Draft</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSave("draft")}
                      className="px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Draft</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSave("publish")}
                      className="px-4 py-2 rounded-xl bg-[#C98294] hover:bg-[#B56F81] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{saving ? "Saving..." : "Publish Live"}</span>
                    </button>
                  </div>
                </div>

                <SmartFieldEditor
                  key={currentSetting.key + (currentSetting.draftData ? "_d" : "_p")}
                  value={formValue}
                  onChange={setFormValue}
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
