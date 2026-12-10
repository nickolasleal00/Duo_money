import { describe, expect, it } from "vitest";
import { base64ToBlob, receiptPathFromValue, validateReceiptFile } from "./receipts";

describe("receiptPathFromValue", () => {
  it("extrai o caminho de links públicos antigos", () => {
    expect(receiptPathFromValue("https://abc.supabase.co/storage/v1/object/public/receipts/user-1/nota.jpg"))
      .toBe("user-1/nota.jpg");
  });

  it("extrai o caminho de links assinados e decodifica caracteres", () => {
    expect(receiptPathFromValue("https://abc.supabase.co/storage/v1/object/sign/receipts/user-1/nota%20a.jpg?token=x"))
      .toBe("user-1/nota a.jpg");
  });

  it("mantém caminhos já salvos no formato novo", () => {
    expect(receiptPathFromValue("user-1/nota.jpg")).toBe("user-1/nota.jpg");
  });

  it("ignora valores vazios, links externos e data URLs", () => {
    expect(receiptPathFromValue(null)).toBeNull();
    expect(receiptPathFromValue("")).toBeNull();
    expect(receiptPathFromValue("https://example.com/nota.jpg")).toBeNull();
    expect(receiptPathFromValue("data:image/jpeg;base64,AAAA")).toBeNull();
  });
});

describe("validateReceiptFile", () => {
  it("aceita fotos e recusa outros formatos", () => {
    expect(() => validateReceiptFile({ size: 10, type: "image/jpeg" })).not.toThrow();
    expect(() => validateReceiptFile({ size: 10, type: "application/pdf" })).toThrow();
    expect(() => validateReceiptFile({ size: 0, type: "image/png" })).toThrow();
  });
});

describe("base64ToBlob", () => {
  it("reconstrói os bytes originais com o tipo informado", () => {
    const blob = base64ToBlob(btoa("\xff\xd8\xffabc"), "image/jpeg");
    expect(blob.type).toBe("image/jpeg");
    expect(blob.size).toBe(6);
  });
});
