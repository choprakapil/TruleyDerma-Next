"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Send, CheckCircle2 } from "lucide-react";
import SmartFieldEditor from "../../../components/admin/SmartFieldEditor";

const TABS = [
  {
    key: "testimonials",
    type: "testimonial",
    label: "Testimonials",
    titleField: "patientName",
    subField: "treatment",
    template: {
      author: "Patient Name",
      patientName: "Patient Name",
      category: "skin",
      badge: "Verified Google Review",
      treatment: "HydraFacial",
      treatmentSlug: "hydra-facial",
      rating: 5,
      branch: "Pitampura, Delhi",
      city: "Pitampura Clinic",
      relativeTime: "Recently",
      dateLabel: "Verified Patient",
      reviewCount: "Verified Patient",
      isLocalGuide: false,
      avatarBg: "bg-[#4285F4]",
      comment: "",
      doctorReply: "",
      status: "PUBLISHED",
      sortOrder: 0,
    },
  },
  {
    key: "beforeAfter",
    type: "beforeAfter",
    label: "Before & After",
    titleField: "title",
    subField: "treatment",
    template: {
      slug: "case-new",
      title: "New Patient Result",
      treatment: "Laser Toning",
      treatmentSlug: "laser-toning",
      category: "skin",
      beforeImage: "/images/patients_slider/patient-skin-glow-rejuvenation-before.jpg",
      afterImage: "/images/patients_slider/patient-skin-glow-rejuvenation-after.jpg",
      combinedImage: "",
      concern: "",
      result: "",
      timeframe: "4 Sessions",
      sessions: "4 Sessions",
      badge: "Verified Patient Result",
      notes: "",
      showInSlider: true,
      showInGallery: true,
      status: "PUBLISHED",
      sortOrder: 0,
    },
  },
  {
    key: "doctors",
    type: "doctor",
    label: "Doctors",
    titleField: "name",
    subField: "role",
    template: {
      slug: "new-doctor",
      name: "Dr. Name",
      honorific: "Dr.",
      role: "Aesthetic Dermatologist",
      title: "Senior Specialist",
      experience: "10+ Years",
      image: "/images/Doctor.png",
      aboutImage: "/images/DrMeghaAggarwal.jpeg",
      secondaryImage: "/images/dr-megha.jpg",
      imageAlt: "Doctor portrait",
      qualifications: [],
      credentials: [],
      stats: [],
      philosophy: "",
      bio: "",
      personalNote: "",
      signatureTitle: "",
      availability: [],
      sortOrder: 0,
      isActive: true,
    },
  },
  {
    key: "branches",
    type: "branch",
    label: "Clinic Branches",
    titleField: "name",
    subField: "city",
    template: {
      slug: "new-branch",
      name: "New Clinic Branch",
      fullName: "Truly Derma Clinic — Branch",
      city: "New Delhi",
      address: "",
      shortAddress: "",
      landmark: "",
      pincode: "",
      phone: "+91 75910 55566",
      mapQuery: "",
      mapEmbedUrl: "",
      metroStation: "",
      parking: "",
      hours: "Mon - Sat: 10:30 AM - 8:00 PM",
      sortOrder: 0,
      isActive: true,
    },
  },
  {
    key: "faqs",
    type: "faq",
    label: "FAQs",
    titleField: "question",
    subField: "category",
    template: {
      category: "General & Appointments",
      question: "New Frequently Asked Question?",
      answer: "",
      sortOrder: 0,
      isVisible: true,
    },
  },
  {
    key: "navigation",
    type: "navigation",
    label: "Navigation Menus",
    titleField: "label",
    subField: "location",
    template: {
      location: "HEADER",
      label: "New Link",
      href: "/",
      sortOrder: 0,
      isExternal: false,
      isVisible: true,
    },
  },
];

export default function AdminCollectionsPage() {
  const [collections, setCollections] = useState({});
  const [activeTabKey, setActiveTabKey] = useState("testimonials");
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const activeTab = TABS.find((t) => t.key === activeTabKey) || TABS[0];
  const items = collections[activeTabKey] || [];

  const loadAll = async (preserveTab = activeTabKey, preserveId = null) => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/cms/collections");
      const json = await res.json();
      if (json.success) {
        setCollections(json.data || {});
        const list = json.data?.[preserveTab] || [];
        const pick = list.find((x) => x.id === preserveId) || list[0];
        if (pick) {
          setSelectedId(pick.id);
          setForm(pick);
        } else {
          setSelectedId(null);
          setForm({});
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll("testimonials");
  }, []);

  const switchTab = (tabKey) => {
    setActiveTabKey(tabKey);
    const list = collections[tabKey] || [];
    if (list[0]) {
      setSelectedId(list[0].id);
      setForm(list[0]);
    } else {
      setSelectedId(null);
      setForm({});
    }
  };

  const handleNew = () => {
    setSelectedId("NEW");
    setForm({ ...activeTab.template });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const isNew = selectedId === "NEW";
      const res = await fetch("/api/v1/admin/cms/collections", {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isNew ? { type: activeTab.type, data: form } : { type: activeTab.type, id: selectedId, data: form }
        ),
      });
      const json = await res.json();
      if (json.success) {
        await loadAll(activeTabKey, json.data?.id || selectedId);
        flash(`${activeTab.label} saved & published live!`);
      } else {
        flash(json.error?.message || "Save failed");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedId || selectedId === "NEW") return;
    if (!confirm("Delete this item?")) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/cms/collections?type=${activeTab.type}&id=${selectedId}`, {
        method: "DELETE",
      });
      if ((await res.json()).success) {
        await loadAll(activeTabKey);
        flash("Item deleted.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-charcoal-900">Clinic, Proof & Navigation</h1>
          <p className="text-xs text-slate-600">
            Manage Testimonials, Before & After cases, Doctor profiles, Branches, FAQs, and Header/Footer Menus.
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
            <span>Add {activeTab.label.replace(/s$/, "")}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => switchTab(t.key)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
              activeTabKey === t.key
                ? "bg-[#C98294] text-white border-[#C98294] shadow-sm"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {t.label} ({(collections[t.key] || []).length})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-2 max-h-[75vh] overflow-y-auto">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  setForm(item);
                }}
                className={`w-full text-left p-3 rounded-xl border transition-all ${
                  selectedId === item.id ? "border-[#C98294] bg-rose-50/50" : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="text-xs font-bold text-charcoal-900 truncate">
                  {item[activeTab.titleField] || item.id}
                </div>
                <div className="text-[10px] text-slate-500 truncate">{item[activeTab.subField] || ""}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            {selectedId ? (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <h2 className="font-serif text-xl font-bold text-charcoal-900">
                    {selectedId === "NEW" ? `New ${activeTab.label}` : form[activeTab.titleField] || "Edit Item"}
                  </h2>
                  <div className="flex items-center gap-2">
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
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSave}
                      className="px-4 py-2 rounded-xl bg-[#C98294] hover:bg-[#B56F81] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{saving ? "Saving..." : "Save & Publish"}</span>
                    </button>
                  </div>
                </div>

                <SmartFieldEditor
                  key={`${activeTabKey}_${selectedId}`}
                  value={(() => {
                    const clean = { ...form };
                    delete clean.id;
                    delete clean.createdAt;
                    delete clean.updatedAt;
                    return clean;
                  })()}
                  onChange={(next) => setForm({ ...form, ...next })}
                />
              </>
            ) : (
              <p className="text-xs text-slate-500">Select an item or click Add to create one.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
