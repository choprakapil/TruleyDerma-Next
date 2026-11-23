"use client";

import { useState, useEffect, useCallback } from "react";
import {
  CalendarCheck,
  Search,
  Filter,
  Download,
  Phone,
  MessageCircle,
  Clock,
  MapPin,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  Plus,
  Send,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  Calendar,
} from "lucide-react";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "NEW", label: "New (Unread)" },
  { value: "CONTACTED", label: "Contacted" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "RESCHEDULED", label: "Rescheduled" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const BRANCH_OPTIONS = [
  { value: "ALL", label: "All Branches" },
  { value: "New Delhi", label: "New Delhi" },
  { value: "Gurugram", label: "Gurugram" },
  { value: "South Delhi", label: "South Delhi" },
];

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, totalRecords: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [selectedBranch, setSelectedBranch] = useState("ALL");

  // Selected booking for detail modal
  const [activeBooking, setActiveBooking] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [updateStatus, setUpdateStatus] = useState("");
  const [newNote, setNewNote] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);
  const [submittingStatus, setSubmittingStatus] = useState(false);
  const [actionSuccess, setActionSuccess] = useState("");
  const [actionError, setActionError] = useState("");

  const fetchBookings = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "15",
        search: search.trim(),
        status: selectedStatus,
        branch: selectedBranch,
      });

      const res = await fetch(`/api/v1/admin/bookings?${params.toString()}`);
      const data = await res.json();
      if (data.success && data.data) {
        setBookings(data.data.bookings || []);
        setPagination(data.data.pagination || { page: 1, limit: 15, totalRecords: 0, totalPages: 1 });
      }
    } catch (err) {
      console.error("Failed to load bookings:", err);
    } finally {
      setLoading(false);
    }
  }, [search, selectedStatus, selectedBranch]);

  useEffect(() => {
    fetchBookings(1);
  }, [fetchBookings]);

  const openBookingDetails = async (id) => {
    setModalLoading(true);
    setActionSuccess("");
    setActionError("");
    try {
      const res = await fetch(`/api/v1/admin/bookings/${id}`);
      const data = await res.json();
      if (data.success && data.data?.booking) {
        setActiveBooking(data.data.booking);
        setUpdateStatus(data.data.booking.status);
      }
    } catch (err) {
      console.error("Failed to fetch booking details:", err);
    } finally {
      setModalLoading(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!activeBooking || updateStatus === activeBooking.status) return;
    setSubmittingStatus(true);
    setActionSuccess("");
    setActionError("");
    try {
      const res = await fetch(`/api/v1/admin/bookings/${activeBooking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: updateStatus }),
      });
      const data = await res.json();
      if (data.success && data.data?.booking) {
        setActiveBooking((prev) => ({ ...prev, status: updateStatus }));
        setActionSuccess("Status updated successfully.");
        fetchBookings(pagination.page);
      } else {
        setActionError(data.error?.message || "Failed to update status.");
      }
    } catch (err) {
      setActionError("Server error updating status.");
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim() || !activeBooking) return;
    setSubmittingNote(true);
    setActionSuccess("");
    setActionError("");
    try {
      const res = await fetch("/api/v1/admin/enquiry-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: activeBooking.id,
          note: newNote.trim(),
        }),
      });
      const data = await res.json();
      if (data.success && data.data?.note) {
        setActiveBooking((prev) => ({
          ...prev,
          notes: [data.data.note, ...(prev.notes || [])],
        }));
        setNewNote("");
        setActionSuccess("Clinical follow-up note recorded.");
        fetchBookings(pagination.page);
      } else {
        setActionError(data.error?.message || "Failed to record note.");
      }
    } catch (err) {
      setActionError("Server error recording note.");
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleExportCSV = () => {
    const params = new URLSearchParams();
    if (selectedStatus && selectedStatus !== "ALL") params.set("status", selectedStatus);
    if (selectedBranch && selectedBranch !== "ALL") params.set("branch", selectedBranch);
    if (search.trim()) params.set("search", search.trim());
    window.open(`/api/v1/admin/export/bookings?${params.toString()}`, "_blank");
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "NEW":
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">New</span>;
      case "CONTACTED":
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">Contacted</span>;
      case "CONFIRMED":
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Confirmed</span>;
      case "RESCHEDULED":
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">Rescheduled</span>;
      case "COMPLETED":
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">Completed</span>;
      case "CANCELLED":
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-500 border border-gray-200">Cancelled</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-[#C98294]" />
            Appointment Bookings
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time appointment requests submitted by patients across clinics.
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-sm shadow-sm transition-colors"
        >
          <Download className="w-4 h-4 text-slate-500" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, phone, email, reference (TD-2026-XXXX) or treatment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#C98294]/20 focus:border-[#C98294]"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap gap-3">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#C98294]/20 focus:border-[#C98294]"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#C98294]/20 focus:border-[#C98294]"
          >
            {BRANCH_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            <div className="inline-block animate-spin w-6 h-6 border-2 border-slate-300 border-t-[#C98294] rounded-full mb-3" />
            <p>Loading appointment records...</p>
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="font-medium text-slate-700">No appointments found</p>
            <p className="text-xs text-slate-400 mt-1">Try adjusting your search filters or status criteria.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Ref Code</th>
                  <th className="py-3.5 px-4">Patient</th>
                  <th className="py-3.5 px-4">Treatment</th>
                  <th className="py-3.5 px-4">Clinic / Slot</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Submitted</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#C98294]">
                      {b.referenceCode}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">{b.patientName}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{b.phone}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-medium text-slate-800">{b.treatmentName}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1 text-slate-700 text-xs font-medium">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{b.branchName}</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{b.preferredDate || "Any date"} • {b.timeSlot || "Flexible"}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {getStatusBadge(b.status)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {new Date(b.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => openBookingDetails(b.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-[#C98294] hover:text-white text-slate-700 text-xs font-medium transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="px-4 py-3.5 border-t border-slate-200 bg-white flex items-center justify-between">
          <div className="text-xs text-slate-500">
            Showing <span className="font-medium">{bookings.length}</span> of{" "}
            <span className="font-medium">{pagination.totalRecords}</span> bookings
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchBookings(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs text-slate-600 font-medium px-2">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              onClick={() => fetchBookings(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Detail Slide-over / Modal */}
      {activeBooking && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm text-[#C98294]">
                    {activeBooking.referenceCode}
                  </span>
                  {getStatusBadge(activeBooking.status)}
                </div>
                <h2 className="text-lg font-serif font-bold text-slate-900 mt-1">
                  {activeBooking.patientName}
                </h2>
              </div>
              <button
                onClick={() => setActiveBooking(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {actionSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{actionSuccess}</span>
                </div>
              )}
              {actionError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Patient Quick Contact Cards */}
              <div className="grid grid-cols-2 gap-3">
                <a
                  href={`tel:${activeBooking.phone}`}
                  className="flex items-center justify-center gap-2 p-3 rounded-xl border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition-colors"
                >
                  <Phone className="w-4 h-4 text-emerald-600" />
                  <span>Call {activeBooking.phone}</span>
                </a>

                <a
                  href={`https://wa.me/91${activeBooking.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                    `Hello ${activeBooking.patientName}, regarding your TrulyDerma appointment enquiry (${activeBooking.referenceCode}) for ${activeBooking.treatmentName}...`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 p-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-medium text-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  <span>WhatsApp Patient</span>
                </a>
              </div>

              {/* Booking Specifications */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Treatment</span>
                  <span className="font-semibold text-slate-800">{activeBooking.treatmentName}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Clinic Branch</span>
                  <span className="font-semibold text-slate-800">{activeBooking.branchName}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Preferred Schedule</span>
                  <span className="font-semibold text-slate-800">
                    {activeBooking.preferredDate || "Any Date"} • {activeBooking.timeSlot || "Flexible"}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Email</span>
                  <span className="font-semibold text-slate-800">{activeBooking.email || "—"}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Lead Source</span>
                  <span className="font-mono text-slate-600">{activeBooking.source || "WEBSITE"}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500 font-medium">Received At</span>
                  <span className="text-slate-600">
                    {new Date(activeBooking.createdAt).toLocaleString("en-IN")}
                  </span>
                </div>
                {activeBooking.concerns && (
                  <div className="pt-2 border-t border-slate-200/60">
                    <span className="text-slate-500 font-medium block mb-1">Patient Comments:</span>
                    <p className="text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200 italic">
                      "{activeBooking.concerns}"
                    </p>
                  </div>
                )}
              </div>

              {/* Status Update Control */}
              <div className="p-4 rounded-xl border border-slate-200 space-y-3">
                <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider block">
                  Workflow Status Management
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={updateStatus}
                    onChange={(e) => setUpdateStatus(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#C98294]/20 focus:border-[#C98294]"
                  >
                    {STATUS_OPTIONS.filter((o) => o.value !== "ALL").map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleStatusUpdate}
                    disabled={submittingStatus || updateStatus === activeBooking.status}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-[#C98294] text-white text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {submittingStatus ? "Saving..." : "Update Status"}
                  </button>
                </div>
              </div>

              {/* Internal Clinical & Reception Notes */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Internal Staff Notes & Timeline ({activeBooking.notes?.length || 0})
                </h3>

                {/* Add Note Input */}
                <form onSubmit={handleAddNote} className="space-y-2">
                  <textarea
                    rows={3}
                    placeholder="Record patient follow-up, consultation notes, doctor assigned..."
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#C98294]/20 focus:border-[#C98294]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingNote || !newNote.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C98294] hover:bg-[#b06f80] text-white text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{submittingNote ? "Recording..." : "Record Note"}</span>
                    </button>
                  </div>
                </form>

                {/* Note Feed */}
                <div className="space-y-2.5 pt-2">
                  {(!activeBooking.notes || activeBooking.notes.length === 0) ? (
                    <p className="text-xs text-slate-400 italic">No staff notes recorded yet.</p>
                  ) : (
                    activeBooking.notes.map((n) => (
                      <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="font-semibold text-slate-700">
                            {n.adminUser?.name || "Staff Member"}
                          </span>
                          <span>
                            {new Date(n.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p className="text-slate-800 whitespace-pre-wrap">{n.note}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
