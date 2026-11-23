import { z } from "zod";

export const BookingStatusEnum = z.enum([
  "NEW",
  "CONTACTED",
  "CONFIRMED",
  "RESCHEDULED",
  "COMPLETED",
  "CANCELLED",
]);

// Indian mobile phone: 10 digits starting with 6-9, optionally prefixed with +91 or 0
export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s\-\(\)]/g, ""))
  .refine(
    (val) => /^(\+91)?[0]?(91)?[6789]\d{9}$/.test(val),
    "Please enter a valid 10-digit Indian mobile number"
  );

export const bookingSubmissionSchema = z.object({
  patientName: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name cannot exceed 100 characters"),
  phone: indianPhoneSchema,
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .max(150, "Email cannot exceed 150 characters")
    .optional()
    .or(z.literal("")),
  branchName: z
    .string()
    .trim()
    .min(2, "Please select a clinic location")
    .max(100),
  treatmentName: z
    .string()
    .trim()
    .min(2, "Please select a treatment")
    .max(100),
  preferredDate: z.string().trim().max(50).optional().or(z.literal("")),
  timeSlot: z.string().trim().max(50).optional().or(z.literal("")),
  concerns: z.string().trim().max(1000, "Notes cannot exceed 1000 characters").optional().or(z.literal("")),
  consent: z.boolean().default(true),
  honeypot: z.string().max(0, "Bot detected").optional().or(z.literal("")),
});

export const contactEnquirySubmissionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name cannot exceed 100 characters"),
  phone: indianPhoneSchema,
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .max(150, "Email cannot exceed 150 characters")
    .optional()
    .or(z.literal("")),
  subject: z.string().trim().max(150).optional().or(z.literal("")),
  message: z
    .string()
    .trim()
    .min(5, "Message must be at least 5 characters")
    .max(2000, "Message cannot exceed 2000 characters"),
  honeypot: z.string().max(0, "Bot detected").optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const statusUpdateSchema = z.object({
  status: BookingStatusEnum,
  assignedTo: z.string().trim().max(100).optional().nullable(),
});

export const enquiryNoteSchema = z
  .object({
    bookingId: z.string().uuid().optional().nullable(),
    contactEnquiryId: z.string().uuid().optional().nullable(),
    note: z
      .string()
      .trim()
      .min(2, "Note must be at least 2 characters")
      .max(2000, "Note cannot exceed 2000 characters"),
  })
  .refine(
    (data) => (data.bookingId && !data.contactEnquiryId) || (!data.bookingId && data.contactEnquiryId),
    {
      message: "Note must belong to exactly one parent: either bookingId or contactEnquiryId.",
    }
  );
