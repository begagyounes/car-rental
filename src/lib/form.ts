import { en } from "@/content/en";

export type ActionState = {
  error?: string;
  message?: string;
  // A path to show as a copyable link.
  link?: string;
};

export function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export function integer(form: FormData, name: string): number | null {
  const value = text(form, name);
  return /^\d{1,9}$/.test(value) ? Number(value) : null;
}

export function decimal(form: FormData, name: string): number | null {
  const value = text(form, name);
  return /^-?\d{1,3}(\.\d+)?$/.test(value) ? Number(value) : null;
}

// Database errors become text a person can act on. Database functions raise
// short codes that match keys of en.errors.
export function errorText(error: { code?: string; message?: string }): string {
  const known = en.errors as Record<string, string>;
  if (error.message && known[error.message]) return known[error.message];
  if (error.code === "23505") return en.errors.duplicate;
  if (error.code === "23P01") return en.errors.overlap;
  if (error.code === "23503") return en.errors.inUse;
  if (error.code === "23514" || error.code === "23502") return en.errors.invalid;
  if (error.code === "42501") return en.errors.notAllowed;
  console.error("Request failed:", error.code, error.message);
  return en.errors.generic;
}

const documentTypes: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};
const photoTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Sizes match the bucket limits in the database.
export const uploadRules = {
  document: { types: documentTypes, maxBytes: 8 * 1024 * 1024 },
  photo: { types: photoTypes, maxBytes: 5 * 1024 * 1024 },
};

export function file(form: FormData, name: string, kind: keyof typeof uploadRules) {
  const value = form.get(name);
  const { types, maxBytes } = uploadRules[kind];
  if (!(value instanceof File) || value.size === 0 || value.size > maxBytes) return null;
  const extension = types[value.type];
  return extension ? { value, extension } : null;
}
