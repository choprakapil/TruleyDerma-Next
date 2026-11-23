"use client";

import { useState, useEffect } from "react";
import {
  UserCheck,
  Shield,
  Server,
  Database,
  Clock,
  Key,
  LogOut,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { useRouter } from "next/navigation";

export default function AdminProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/admin/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data?.user) {
          setUser(data.data.user);
        }
      })
      .catch((err) => console.error("Error fetching profile:", err))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/v1/admin/auth/logout", { method: "POST" });
      router.push("/admin/login");
      router.refresh();
    } catch (e) {
      router.push("/admin/login");
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <UserCheck className="w-6 h-6 text-[#C98294]" />
          Staff Profile & System Status
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Authenticated credentials, role privileges, and clinical operational environment.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400 text-sm">
          <div className="inline-block animate-spin w-6 h-6 border-2 border-slate-300 border-t-[#C98294] rounded-full mb-3" />
          <p>Loading profile details...</p>
        </div>
      ) : user ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* User Card */}
          <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 text-[#C98294] flex items-center justify-center font-bold text-2xl uppercase">
                {user.name.charAt(0)}
              </div>
              <div>
                <h2 className="text-xl font-serif font-bold text-slate-900">{user.name}</h2>
                <p className="text-sm text-slate-500">{user.email}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-[#C98294] border border-rose-200">
                    {user.role}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Active Account
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6 space-y-4 text-sm">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Account Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-xs text-slate-500 block">User Identifier</span>
                  <span className="font-mono text-xs text-slate-800 break-all">{user.id}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-xs text-slate-500 block">Assigned Role</span>
                  <span className="font-medium text-slate-800">{user.role}</span>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Session managed via HTTP-Only SameSite cookie.
              </span>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium text-xs border border-rose-200 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
            </div>
          </div>

          {/* System & Security Environment */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#C98294]" />
                Security Standards
              </h3>
              <ul className="text-xs text-slate-600 space-y-2.5">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>Passwords hashed using bcrypt 12 rounds.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>Cryptographically secure 32-byte session tokens.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>Database-enforced session revocation on logout.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>Strict honeypot spam protection on public forms.</span>
                </li>
              </ul>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Server className="w-4 h-4 text-[#C98294]" />
                System Info
              </h3>
              <div className="text-xs space-y-2 text-slate-600">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400">Release Version</span>
                  <span className="font-mono font-medium text-slate-800">v1.0.0-enquiries</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400">Database Engine</span>
                  <span className="font-medium text-slate-800">MariaDB / MySQL</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400">ORM Layer</span>
                  <span className="font-medium text-slate-800">Prisma Client 6.4.0</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-400">Next.js Framework</span>
                  <span className="font-medium text-slate-800">14.2.21 App Router</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
