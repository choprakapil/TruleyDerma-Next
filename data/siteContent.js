// =============================================================================
// TRULY DERMA — CENTRAL CONTENT REGISTRY (COMPATIBILITY LAYER)
// =============================================================================
// All marketing, clinical, layout, and branch content is now canonically stored
// in JSON files within /content/ and loaded via /lib/content.js.
// This file serves as a transparent compatibility export layer for existing imports.
// =============================================================================

export * from "../lib/content.js";
export { default } from "../lib/content.js";
