import { z } from "zod";

export const BookingStatusEnum = z.enum([
  "NEW",
  "CONTACTED",
  "CONFIRMED",
  "RESCHEDULED",
  "COMPLETED",
  "CANCELLED",
]);

// Indian mobile phone: 10 digits starting with 6-9, optionally prefixed with +91, 91, or 0
// Automatically normalizes to canonical E.164 format: +91XXXXXXXXXX
export const indianPhoneSchema = z
  .string({ required_error: "Phone number is required" })
  .trim()
  .transform((val) => val.replace(/[\s\-\(\)\.]/g, ""))
  .refine(
    (val) => /^(?:\+91|91|0)?([6-9]\d{9})$/.test(val),
    "Please enter a valid 10-digit Indian mobile number (e.g. +91 98765 43210)"
  )
  .transform((val) => {
    const match = val.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
    return `+91${match[1]}`;
  });

export const idempotencyKeySchema = z.string().uuid("A valid UUID idempotency key is required");

export const bookingSubmissionSchema = z.object({
  idempotencyKey: idempotencyKeySchema,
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
  consent: z.literal(true, {
    errorMap: () => ({ message: "Explicit affirmative consent is required to process your consultation request" }),
  }),
  honeypot: z.string().optional().or(z.literal("")),
});

export const contactEnquirySubmissionSchema = z.object({
  idempotencyKey: idempotencyKeySchema,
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
  honeypot: z.string().optional().or(z.literal("")),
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
