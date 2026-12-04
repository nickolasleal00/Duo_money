import { describe, expect, it } from "vitest";
import { validateInvoiceFile, validatePreparedPages, friendlyInvoiceError } from "./invoice-file";

describe("invoice input safety", () => {
  it("rejects uploads above the 10 MB limit", () => {
    expect(() => validateInvoiceFile({ size: 10 * 1024 * 1024 + 1, type: "application/pdf" })).toThrow();
    expect(() => validateInvoiceFile({ size: 10 * 1024 * 1024, type: "application/pdf" })).not.toThrow();
  });
  it("accepts supported formats and rejects unsupported documents", () => {
    for (const type of ["application/pdf", "image/jpeg", "image/png", "image/webp"]) expect(() => validateInvoiceFile({ size: 100, type })).not.toThrow();
    expect(() => validateInvoiceFile({ size: 100, type: "text/html" })).toThrow();
  });
  it("rejects oversized prepared data without truncating pages", () => {
    expect(() => validatePreparedPages([{ mimeType: "image/jpeg", data: "a".repeat(2_000_001) }])).toThrow();
    expect(() => validatePreparedPages(Array.from({ length: 31 }, () => ({ mimeType: "image/jpeg", data: "a" })))).toThrow();
  });
  it("clears technical network errors", () => {
    expect(friendlyInvoiceError(new Error("Failed to send a request to the Edge Function"))).toContain("Verifique sua conexão");
  });
});