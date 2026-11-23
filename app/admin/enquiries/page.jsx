"use client";

import { useState, useEffect, useCallback } from "react";
import {
  MessageSquare,
  Search,
  Download,
  Phone,
  Mail,
  MessageCircle,
  Eye,
  X,
  Send,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Inbox,
} from "lucide-react";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "NEW", label: "New (Unread)" },
  { value: "CONTACTED", label: "Contacted" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

export default function AdminEnquiriesPage() {
  const [enquiries, setEnquiries] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, totalRecords: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("ALL");

  // Selected enquiry for detail modal
  const [activeEnquiry, setActiveEnquiry] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [updateStatus, setUpdateStatus] = useState("");
  const [newNote, setNewNote] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);
  const [submittingStatus, setSubmittingStatus] = useState(false);
  const [actionSuccess, setActionSuccess] = useState("");
  const [actionError, setActionError] = useState("");

  const fetchEnquiries = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "15",
        search: search.trim(),
        status: selectedStatus,
      });

      const res = await fetch(`/api/v1/admin/contact-enquiries?${params.toString()}`);
      const data = await res.json();
      if (data.success && data.data) {
        setEnquiries(data.data.enquiries || []);
        setPagination(data.data.pagination || { page: 1, limit: 15, totalRecords: 0, totalPages: 1 });
      }
    } catch (err) {
      console.error("Failed to load contact enquiries:", err);
    } finally {
      setLoading(false);
    }
  }, [search, selectedStatus]);

  useEffect(() => {
    fetchEnquiries(1);
  }, [fetchEnquiries]);

  const openEnquiryDetails = async (id) => {
    setModalLoading(true);
    setActionSuccess("");
    setActionError("");
    try {
      const res = await fetch(`/api/v1/admin/contact-enquiries/${id}`);
      const data = await res.json();
      if (data.success && data.data?.enquiry) {
        setActiveEnquiry(data.data.enquiry);
        setUpdateStatus(data.data.enquiry.status);
      }
    } catch (err) {
      console.error("Failed to fetch enquiry details:", err);
    } finally {
      setModalLoading(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!activeEnquiry || updateStatus === activeEnquiry.status) return;
    setSubmittingStatus(true);
    setActionSuccess("");
    setActionError("");
    try {
      const res = await fetch(`/api/v1/admin/contact-enquiries/${activeEnquiry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: updateStatus }),
      });
      const data = await res.json();
      if (data.success && data.data?.enquiry) {
        setActiveEnquiry((prev) => ({ ...prev, status: updateStatus }));
        setActionSuccess("Status updated successfully.");
        fetchEnquiries(pagination.page);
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
    if (!newNote.trim() || !activeEnquiry) return;
    setSubmittingNote(true);
    setActionSuccess("");
    setActionError("");
    try {
      const res = await fetch("/api/v1/admin/enquiry-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactEnquiryId: activeEnquiry.id,
          note: newNote.trim(),
        }),
      });
      const data = await res.json();
      if (data.success && data.data?.note) {
        setActiveEnquiry((prev) => ({
          ...prev,
          notes: [data.data.note, ...(prev.notes || [])],
        }));
        setNewNote("");
        setActionSuccess("Follow-up note recorded.");
        fetchEnquiries(pagination.page);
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
    if (search.trim()) params.set("search", search.trim());
    window.open(`/api/v1/admin/export/contact-enquiries?${params.toString()}`, "_blank");
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "NEW":
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">New</span>;
      case "CONTACTED":
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">Contacted</span>;
      case "RESOLVED":
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Resolved</span>;
      case "CLOSED":
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">Closed</span>;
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
            <MessageSquare className="w-6 h-6 text-[#C98294]" />
            General Contact Enquiries
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Questions, general clinical queries and treatment guidance requests submitted via the Contact page.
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

      {/* Search and Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, phone, email, reference code (TD-2026-XXXX) or subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#C98294]/20 focus:border-[#C98294]"
          />
        </div>

        <div>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full md:w-auto px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#C98294]/20 focus:border-[#C98294]"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Enquiries Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            <div className="inline-block animate-spin w-6 h-6 border-2 border-slate-300 border-t-[#C98294] rounded-full mb-3" />
            <p>Loading enquiries...</p>
          </div>
        ) : enquiries.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Inbox className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="font-medium text-slate-700">No enquiries found</p>
            <p className="text-xs text-slate-400 mt-1">Try adjusting your search filters or status criteria.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Ref Code</th>
                  <th className="py-3.5 px-4">Enquirer</th>
                  <th className="py-3.5 px-4">Subject & Message</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enquiries.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#C98294]">
                      {e.referenceCode}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">{e.name}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{e.phone}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-medium text-slate-800 truncate">{e.subject || "General Consultation"}</div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">{e.message}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      {getStatusBadge(e.status)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {new Date(e.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => openEnquiryDetails(e.id)}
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
            Showing <span className="font-medium">{enquiries.length}</span> of{" "}
            <span className="font-medium">{pagination.totalRecords}</span> enquiries
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchEnquiries(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs text-slate-600 font-medium px-2">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              onClick={() => fetchEnquiries(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Detail Slide-over / Modal */}
      {activeEnquiry && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm text-[#C98294]">
                    {activeEnquiry.referenceCode}
                  </span>
                  {getStatusBadge(activeEnquiry.status)}
                </div>
                <h2 className="text-lg font-serif font-bold text-slate-900 mt-1">
                  {activeEnquiry.name}
                </h2>
              </div>
              <button
                onClick={() => setActiveEnquiry(null)}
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

              {/* Quick Contact Actions */}
              <div className="grid grid-cols-3 gap-2">
                <a
                  href={`tel:${activeEnquiry.phone}`}
                  className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-xs transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Call</span>
                </a>

                <a
                  href={`https://wa.me/91${activeEnquiry.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                    `Hello ${activeEnquiry.name}, regarding your TrulyDerma enquiry (${activeEnquiry.referenceCode})...`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-medium text-xs transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>WhatsApp</span>
                </a>

                {activeEnquiry.email ? (
                  <a
                    href={`mailto:${activeEnquiry.email}?subject=Regarding your TrulyDerma enquiry ${activeEnquiry.referenceCode}`}
                    className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-medium text-xs transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-blue-600" />
                    <span>Email</span>
                  </a>
                ) : (
                  <div className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-slate-100 bg-slate-50 text-slate-400 text-xs cursor-not-allowed">
                    <Mail className="w-3.5 h-3.5" />
                    <span>No Email</span>
                  </div>
                )}
              </div>

              {/* Enquiry Specifications & Message Body */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Subject</span>
                  <span className="font-semibold text-slate-800">{activeEnquiry.subject || "General Consultation"}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Phone</span>
                  <span className="font-semibold text-slate-800">{activeEnquiry.phone}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Email</span>
                  <span className="font-semibold text-slate-800">{activeEnquiry.email || "—"}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium">Received At</span>
                  <span className="text-slate-600">
                    {new Date(activeEnquiry.createdAt).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="pt-2">
                  <span className="text-slate-500 font-medium block mb-1.5">Submitted Message:</span>
                  <div className="bg-white p-3 rounded-lg border border-slate-200 text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {activeEnquiry.message}
                  </div>
                </div>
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
                    disabled={submittingStatus || updateStatus === activeEnquiry.status}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-[#C98294] text-white text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {submittingStatus ? "Saving..." : "Update Status"}
                  </button>
                </div>
              </div>

              {/* Internal Notes & Timeline */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Internal Staff Notes & Timeline ({activeEnquiry.notes?.length || 0})
                </h3>

                {/* Add Note Input */}
                <form onSubmit={handleAddNote} className="space-y-2">
                  <textarea
                    rows={3}
                    placeholder="Record notes on customer query, phone response, follow-up status..."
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
                  {(!activeEnquiry.notes || activeEnquiry.notes.length === 0) ? (
                    <p className="text-xs text-slate-400 italic">No staff notes recorded yet.</p>
                  ) : (
                    activeEnquiry.notes.map((n) => (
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
