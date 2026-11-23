"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Clock,
  AlertCircle,
  MessageSquare,
  CheckCircle2,
  Users,
  ArrowRight,
  Phone,
  WhatsApp,
  ExternalLink,
} from "lucide-react";

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = () => {
    setLoading(true);
    fetch("/api/v1/admin/dashboard")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load dashboard metrics");
        return res.json();
      })
      .then((res) => {
        if (res.success) setData(res.data);
        else throw new Error(res.error?.message || "Error");
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="py-20 text-center">
        <div className="w-8 h-8 border-3 border-[#C98294] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs text-slate-500 font-medium">Loading clinical metrics from database...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600" />
          <span>{error}</span>
        </div>
        <button
          onClick={loadDashboard}
          className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const stats = data?.stats || {};
  const recentBookings = data?.recentBookings || [];
  const recentEnquiries = data?.recentEnquiries || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-charcoal-900 tracking-tight">
            Clinical Operations Dashboard
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time appointment bookings, patient enquiries, and receptionist triage
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/bookings"
            className="px-4 py-2 rounded-xl bg-[#C98294] hover:bg-[#B56F81] text-white text-xs font-semibold tracking-wide flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <span>View All Bookings</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Bookings</span>
            <CalendarCheck className="w-4 h-4 text-[#C98294]" />
          </div>
          <div className="text-2xl font-bold text-charcoal-900">{stats.totalBookings || 0}</div>
          <div className="text-[11px] text-slate-500 mt-1">Recorded in database</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Today's Inflow</span>
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-charcoal-900">{stats.todayBookings || 0}</div>
          <div className="text-[11px] text-emerald-600 font-medium mt-1">Received today</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Pending Action</span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600">{stats.pendingFollowUps || 0}</div>
          <div className="text-[11px] text-amber-600 mt-1">New or uncontacted</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Confirmed Slots</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-emerald-700">{stats.confirmedBookings || 0}</div>
          <div className="text-[11px] text-slate-500 mt-1">Ready for consultation</div>
        </div>
      </div>

      {/* Two Column Layout: Recent Bookings & Recent Enquiries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Bookings Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-[#C98294]" />
              <h2 className="text-sm font-bold text-charcoal-900">Recent Appointment Bookings</h2>
            </div>
            <Link
              href="/admin/bookings"
              className="text-xs text-[#C98294] hover:underline font-semibold"
            >
              See all
            </Link>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {recentBookings.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">No bookings recorded yet.</div>
            ) : (
              recentBookings.map((b) => (
                <div key={b.id} className="p-4 hover:bg-slate-50/60 transition-colors">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-xs font-bold text-[#C98294]">
                      {b.referenceCode}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        b.status === "NEW"
                          ? "bg-amber-100 text-amber-800"
                          : b.status === "CONFIRMED"
                          ? "bg-emerald-100 text-emerald-800"
                          : b.status === "CONTACTED"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-charcoal-900">{b.patientName}</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {b.treatmentName} • <span className="text-slate-500">{b.branchName}</span>
                  </div>
                  <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-100 text-xs text-slate-500">
                    <span>{b.preferredDate || "Earliest slot"}</span>
                    <a
                      href={`https://wa.me/91${b.phone.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(
                        `Hi ${b.patientName}, this is Truly Derma Clinic regarding your appointment request ${b.referenceCode}.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1"
                    >
                      <span>WhatsApp Patient</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Contact Enquiries Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-500" />
              <h2 className="text-sm font-bold text-charcoal-900">Recent Contact Inquiries</h2>
            </div>
            <Link
              href="/admin/enquiries"
              className="text-xs text-blue-600 hover:underline font-semibold"
            >
              See all
            </Link>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {recentEnquiries.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">No inquiries recorded yet.</div>
            ) : (
              recentEnquiries.map((e) => (
                <div key={e.id} className="p-4 hover:bg-slate-50/60 transition-colors">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-xs font-bold text-blue-600">
                      {e.referenceCode}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        e.status === "NEW"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {e.status}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-charcoal-900">{e.name}</div>
                  <div className="text-xs text-slate-600 mt-0.5 line-clamp-1">{e.message}</div>
                  <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-100 text-xs text-slate-500">
                    <span>{new Date(e.createdAt).toLocaleDateString()}</span>
                    <a
                      href={`tel:${e.phone}`}
                      className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1"
                    >
                      <Phone className="w-3 h-3" />
                      <span>{e.phone}</span>
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
