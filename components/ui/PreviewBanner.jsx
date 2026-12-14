"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, X, ArrowLeft } from "lucide-react";

export default function PreviewBanner({ isPreview }) {
  const router = useRouter();
  const [exiting, setExiting] = useState(false);

  if (!isPreview) return null;

  const handleExit = async () => {
    setExiting(true);
    try {
      await fetch("/api/v1/admin/cms/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enable: false }),
      });
      router.refresh();
    } finally {
      setExiting(false);
    }
  };

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-charcoal-950 text-white shadow-2xl border border-amber-400/50 text-xs font-medium">
      <Eye className="w-4 h-4 text-amber-400 shrink-0" />
      <span>Draft Preview Active</span>
      <Link
        href="/admin/cms"
        className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 transition-colors inline-flex items-center gap-1"
      >
        <ArrowLeft className="w-3 h-3" />
        <span>Admin</span>
      </Link>
      <button
        onClick={handleExit}
        disabled={exiting}
        className="px-2.5 py-1 rounded-full bg-amber-500 hover:bg-amber-600 text-charcoal-950 font-bold transition-colors inline-flex items-center gap-1"
      >
        <X className="w-3 h-3" />
        <span>{exiting ? "Exiting..." : "Exit"}</span>
      </button>
    </div>
  );
}
