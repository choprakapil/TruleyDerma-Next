"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, AlertCircle } from "lucide-react";
import {
  CalendarIcon,
  ClockIcon,
  WhatsAppIcon,
  SparklesIcon,
  PhoneIcon,
  UserIcon,
} from "./LuxuryIcons";
import AnimatedCheckmark from "./AnimatedCheckmark";
import { useSiteContent } from "../providers/SiteContentProvider";

function generateClientUuid() {
  const cryptoApi = typeof globalThis !== "undefined" ? globalThis.crypto : null;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID();
  // RFC 4122 version-4 fallback for runtimes without crypto.randomUUID().
  const bytes = new Uint8Array(16);
  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    cryptoApi.getRandomValues(bytes);
  } else {
    throw new Error("A secure random number generator is required to submit this form.");
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export default function BookingModal({ isOpen, onClose, initialTreatment = "" }) {
  const { allTreatments, clinicContact, messagesContent, bookingContent } = useSiteContent();
  const branches = clinicContact.branches || [];
  const timeSlots = bookingContent?.fields?.timeSlot?.options || [
    "Morning (10:30 AM - 1:00 PM)",
    "Afternoon (1:30 PM - 4:30 PM)",
    "Evening (4:30 PM - 8:00 PM)",
  ];
  const defaultBranchName = branches[0]?.name || "Pitampura Clinic";

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    branch: defaultBranchName,
    treatment: initialTreatment || allTreatments[0]?.slug || "hydra-facial",
    date: "",
    timeSlot: "Morning (10:30 AM - 1:00 PM)",
    concerns: "",
    honeypot: "",
    consent: false,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [bookingResult, setBookingResult] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState(generateClientUuid);

  useEffect(() => {
    if (isOpen) {
      setIdempotencyKey(generateClientUuid());
    }
  }, [isOpen]);

  useEffect(() => {
    if (initialTreatment) {
      setFormData((prev) => ({ ...prev, treatment: initialTreatment }));
    }
  }, [initialTreatment]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errorMessage) setErrorMessage("");
  };

  const handleBookingSubmit = async (e, autoOpenWhatsApp = false) => {
    if (e) e.preventDefault();

    if (!formData.name.trim() || !formData.phone.trim()) {
      setErrorMessage("Please fill in your name and phone number.");
      return;
    }

    if (!formData.consent) {
      setErrorMessage("Please provide your consent to be contacted for your appointment.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    const selectedTreat = allTreatments.find((t) => t.slug === formData.treatment);
    const treatmentName = selectedTreat ? selectedTreat.name : formData.treatment;

    try {
      const response = await fetch("/api/v1/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          idempotencyKey,
          patientName: formData.name.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim() || undefined,
          branchName: formData.branch,
          treatmentName,
          preferredDate: formData.date || undefined,
          timeSlot: formData.timeSlot,
          concerns: formData.concerns.trim() || undefined,
          honeypot: formData.honeypot || undefined,
          consent: formData.consent,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error?.message || "Failed to submit booking request.");
      }

      setBookingResult(result.data);

      // If user clicked WhatsApp button, open WhatsApp AFTER database save confirms success
      if (autoOpenWhatsApp && result.data?.whatsAppContinuationUrl) {
        window.open(result.data.whatsAppContinuationUrl, "_blank");
      }
    } catch (err) {
      console.error("Booking submission error:", err);
      setErrorMessage(err.message || "Network error. Please try again or call us directly.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setBookingResult(null);
    setErrorMessage("");
    setIdempotencyKey(generateClientUuid());
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={resetAndClose}
            className="fixed inset-0 bg-charcoal-900/60 backdrop-blur-md"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 20 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-rose-200 overflow-hidden z-10 max-h-[90vh] flex flex-col"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-brand-rose via-[#DFA6B4] to-brand-rose text-white p-6 sm:p-8 relative">
              <button
                onClick={resetAndClose}
                className="absolute top-6 right-6 p-2 rounded-full text-white/80 hover:text-white hover:bg-white/15 transition-colors"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/20 border border-white/30 text-white text-xs tracking-wider uppercase mb-3 font-semibold">
                <SparklesIcon className="w-3.5 h-3.5" />
                <span>Dr. Megha Aggarwal's Clinic</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-serif font-normal text-white">
                Book Your Appointment
              </h3>
              <p className="text-rose-50 text-sm mt-1 max-w-lg font-sans font-light">
                Experience personalized care and proven treatments at our comfortable Delhi clinics.
              </p>
            </div>

            {/* Content Body */}
            <div className="p-6 sm:p-8 overflow-y-auto">
              {bookingResult ? (
                <div className="py-8 text-center space-y-4">
                  <div className="mx-auto flex items-center justify-center">
                    <AnimatedCheckmark size={72} color="#C98294" />
                  </div>
                  <h4 className="text-2xl font-serif font-normal text-charcoal-900 pt-2">
                    {messagesContent.feedback.bookingSuccessTitle}
                  </h4>
                  <div className="inline-block px-4 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-brand-rose font-mono text-sm font-semibold">
                    Reference Code: {bookingResult.referenceCode}
                  </div>
                  <p className="text-sm max-w-md mx-auto text-charcoal-600 font-sans font-light">
                    Thank you, <span className="font-semibold text-charcoal-900">{bookingResult.patientName || formData.name}</span>. {messagesContent.feedback.bookingSuccessBody}
                  </p>
                  <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
                    <button
                      onClick={resetAndClose}
                      className="px-7 py-3.5 rounded-full bg-white text-charcoal-800 text-xs font-semibold uppercase tracking-wider hover:bg-rose-50 transition-colors border border-rose-200 cursor-pointer"
                    >
                      Close
                    </button>
                    {bookingResult.whatsAppContinuationUrl && (
                      <a
                        href={bookingResult.whatsAppContinuationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-7 py-3.5 rounded-full bg-emerald-600 text-white text-xs font-semibold uppercase tracking-wider hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-md cursor-pointer"
                      >
                        <WhatsAppIcon className="w-4 h-4" />
                        Continue on WhatsApp (Ref: {bookingResult.referenceCode})
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={(e) => handleBookingSubmit(e, false)} className="space-y-4 sm:space-y-5">
                  {errorMessage && (
                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs flex items-center gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Honeypot field for anti-spam */}
                  <input
                    type="text"
                    name="honeypot"
                    value={formData.honeypot}
                    onChange={handleChange}
                    className="hidden"
                    tabIndex="-1"
                    autoComplete="off"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-charcoal-800 uppercase tracking-wider mb-1.5">
                        Full Name *
                      </label>
                      <div className="relative">
                        <div className="absolute left-3.5 top-3 pointer-events-none">
                          <UserIcon className="w-4 h-4" />
                        </div>
                        <input
                          type="text"
                          name="name"
                          required
                          value={formData.name}
                          onChange={handleChange}
                          placeholder="e.g. Radhika Sharma"
                          disabled={isSubmitting}
                          className="w-full pl-10 pr-4 py-2.5 bg-rose-50/30 border border-rose-200/80 rounded-xl text-sm focus:outline-none focus:border-brand-rose focus:ring-1 focus:ring-brand-rose text-charcoal-900 placeholder:text-charcoal-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-charcoal-800 uppercase tracking-wider mb-1.5">
                        Phone / WhatsApp *
                      </label>
                      <div className="relative">
                        <div className="absolute left-3.5 top-3 pointer-events-none">
                          <PhoneIcon className="w-4 h-4" />
                        </div>
                        <input
                          type="tel"
                          name="phone"
                          required
                          value={formData.phone}
                          onChange={handleChange}
                          placeholder="e.g. 9876543210"
                          disabled={isSubmitting}
                          className="w-full pl-10 pr-4 py-2.5 bg-rose-50/30 border border-rose-200/80 rounded-xl text-sm focus:outline-none focus:border-brand-rose focus:ring-1 focus:ring-brand-rose text-charcoal-900 placeholder:text-charcoal-400"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-charcoal-800 uppercase tracking-wider mb-1.5">
                        Clinic Location *
                      </label>
                      <select
                        name="branch"
                        value={formData.branch}
                        onChange={handleChange}
                        disabled={isSubmitting}
                        className="w-full px-4 py-2.5 bg-rose-50/30 border border-rose-200/80 rounded-xl text-sm focus:outline-none focus:border-brand-rose focus:ring-1 focus:ring-brand-rose text-charcoal-900"
                      >
                        {branches.map((b, idx) => (
                          <option key={idx} value={b.name}>
                            {b.name} ({b.address.split(",")[0]})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-charcoal-800 uppercase tracking-wider mb-1.5">
                        Select Treatment *
                      </label>
                      <select
                        name="treatment"
                        value={formData.treatment}
                        onChange={handleChange}
                        disabled={isSubmitting}
                        className="w-full px-4 py-2.5 bg-rose-50/30 border border-rose-200/80 rounded-xl text-sm focus:outline-none focus:border-brand-rose focus:ring-1 focus:ring-brand-rose text-charcoal-900"
                      >
                        {allTreatments.map((t) => (
                          <option key={t.slug} value={t.slug}>
                            {t.name} ({t.category})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-charcoal-800 uppercase tracking-wider mb-1.5">
                        Preferred Date
                      </label>
                      <div className="relative">
                        <div className="absolute left-3.5 top-3 pointer-events-none">
                          <CalendarIcon className="w-4 h-4" />
                        </div>
                        <input
                          type="date"
                          name="date"
                          value={formData.date}
                          onChange={handleChange}
                          disabled={isSubmitting}
                          className="w-full pl-10 pr-4 py-2.5 bg-rose-50/30 border border-rose-200/80 rounded-xl text-sm focus:outline-none focus:border-brand-rose focus:ring-1 focus:ring-brand-rose text-charcoal-900"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-charcoal-800 uppercase tracking-wider mb-1.5">
                        Preferred Time Slot
                      </label>
                      <div className="relative">
                        <div className="absolute left-3.5 top-3 pointer-events-none">
                          <ClockIcon className="w-4 h-4" />
                        </div>
                        <select
                          name="timeSlot"
                          value={formData.timeSlot}
                          onChange={handleChange}
                          disabled={isSubmitting}
                          className="w-full pl-10 pr-4 py-2.5 bg-rose-50/30 border border-rose-200/80 rounded-xl text-sm focus:outline-none focus:border-brand-rose focus:ring-1 focus:ring-brand-rose text-charcoal-900"
                        >
                          {timeSlots.map((slot) => (
                            <option key={slot}>{slot}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-charcoal-800 uppercase tracking-wider mb-1.5">
                      Specific Skin/Hair Concerns (Optional)
                    </label>
                    <textarea
                      name="concerns"
                      rows={2}
                      value={formData.concerns}
                      onChange={handleChange}
                      disabled={isSubmitting}
                      placeholder="e.g. Mild pigmentation, want review before upcoming wedding"
                      className="w-full px-4 py-2.5 bg-rose-50/30 border border-rose-200/80 rounded-xl text-sm focus:outline-none focus:border-brand-rose focus:ring-1 focus:ring-brand-rose text-charcoal-900 resize-none placeholder:text-charcoal-400"
                    ></textarea>
                  </div>

                  {/* Explicit Consent Checkbox */}
                  <div className="flex items-start gap-2.5 pt-1 pb-1">
                    <input
                      type="checkbox"
                      id="booking-consent"
                      name="consent"
                      checked={formData.consent}
                      onChange={(e) => {
                        setFormData((prev) => ({ ...prev, consent: e.target.checked }));
                        if (errorMessage) setErrorMessage("");
                      }}
                      disabled={isSubmitting}
                      className="mt-0.5 h-4 w-4 rounded border-rose-300 text-brand-rose focus:ring-brand-rose cursor-pointer"
                    />
                    <label htmlFor="booking-consent" className="text-xs text-charcoal-700 leading-snug cursor-pointer select-none">
                      I give my explicit consent to be contacted by TrulyDerma for consultation scheduling and appointment details. <span className="text-brand-rose font-bold">*</span>
                    </label>
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={(e) => handleBookingSubmit(e, true)}
                      className="flex-1 px-6 py-3.5 rounded-xl bg-gradient-to-r from-brand-rose via-[#DFA6B4] to-brand-rose text-white font-semibold text-xs tracking-wider uppercase flex items-center justify-center gap-2.5 hover:opacity-95 active:scale-[0.99] transition-all shadow-md shadow-brand-rose/25 cursor-pointer disabled:opacity-50"
                    >
                      <WhatsAppIcon className="w-4 h-4" />
                      <span>{isSubmitting ? "Saving Request..." : "WhatsApp Booking"}</span>
                    </button>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-6 py-3.5 rounded-xl bg-white text-charcoal-800 font-semibold text-xs tracking-wider uppercase hover:bg-rose-50 active:scale-[0.99] transition-all border border-rose-200 disabled:opacity-50"
                    >
                      {isSubmitting ? "Saving..." : "Request Callback"}
                    </button>
                  </div>

                  <p className="text-center text-[11px] text-charcoal-500 pt-1 font-sans">
                    Private & confidential. Under clinical supervision of Dr. Megha Aggarwal.
                  </p>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
