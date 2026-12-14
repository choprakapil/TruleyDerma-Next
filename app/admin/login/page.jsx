"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail, AlertCircle, ArrowRight, Sparkles } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawFrom = searchParams.get("from");
  const from =
    !rawFrom || rawFrom === "/admin" || rawFrom === "/admin/" || rawFrom.startsWith("/admin/login")
      ? "/admin/dashboard"
      : rawFrom;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/v1/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Invalid credentials.");
      }

      router.push(from);
      router.refresh();
    } catch (err) {
      setError(err.message || "Failed to log in.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl shadow-xl shadow-rose-950/5 border border-rose-100 p-8 sm:p-10">
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-charcoal-700 uppercase tracking-wider mb-2">
            Staff Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="reception@trulyderma.com"
              className="w-full pl-11 pr-4 py-3 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#C98294]/20 focus:border-[#C98294] transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-charcoal-700 uppercase tracking-wider mb-2">
            Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full pl-11 pr-4 py-3 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#C98294]/20 focus:border-[#C98294] transition-all"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 rounded-2xl bg-charcoal-900 hover:bg-[#C98294] text-white text-sm font-semibold tracking-wide transition-all duration-300 shadow-md flex items-center justify-center gap-2 group disabled:opacity-60"
        >
          <span>{isLoading ? "Signing in..." : "Access Operations"}</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </button>
      </form>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FFFDFD] via-[#FFF5F7] to-[#FCEEF2] flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-md">
        {/* Brand Badge */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-rose-200 text-[#C98294] text-xs font-semibold uppercase tracking-widest shadow-sm mb-4">
            <Sparkles className="w-3.5 h-3.5 text-[#C98294]" />
            <span>Clinical Operations Portal</span>
          </div>
          <h1 className="text-3xl font-serif font-bold text-charcoal-900 tracking-tight">
            Truly<span className="italic text-[#C98294]">Derma</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">Authorized Medical & Reception Staff Only</p>
        </div>

        <Suspense fallback={
          <div className="bg-white rounded-3xl p-8 text-center text-slate-400 text-sm">
            Loading authentication portal...
          </div>
        }>
          <LoginForm />
        </Suspense>

        <div className="text-center mt-6 text-xs text-slate-400">
          Protected by Argon2id / bcrypt cryptographic session control.
        </div>
      </div>
    </div>
  );
}
