import { describe, expect, it, mock } from "bun:test";
import axios from "axios";
import { login, redactDebugData, searchAppointments, searchDoctors, simplifyString } from "../src/api";

mock.module("axios", () => ({
  default: {
    post: mock(() => Promise.resolve({ data: {} })),
    get: mock(() => Promise.resolve({ data: {} })),
    interceptors: {
      request: { use: mock(() => undefined) },
      response: { use: mock(() => undefined) },
    },
    isAxiosError: mock(() => false),
  },
}));

const postMock = axios.post as unknown as ReturnType<typeof mock>;

describe("API utilities", () => {
  it("simplifies Turkish characters and whitespace", () => {
    expect(simplifyString("İstanbul Büyükşehir")).toBe("istanbulbuyuksehir");
    expect(simplifyString("ÇğŞ üÖ Iİ")).toBe("cgsuoii");
  });

  it("redacts sensitive values recursively", () => {
    expect(
      redactDebugData({
        data: { jwt: "secret-token", kullaniciAdi: "12345678901" },
        nested: [{ parola: "secret-password", visible: "ok" }],
      })
    ).toEqual({
      data: { jwt: "[REDACTED]", kullaniciAdi: "[REDACTED]" },
      nested: [{ parola: "[REDACTED]", visible: "ok" }],
    });
  });

  it("sends the login payload to the MHRS endpoint", async () => {
    postMock.mockResolvedValueOnce({
      data: {
        data: { jwt: "token123", kullaniciAdi: "Test", kullaniciSoyadi: "User" },
      },
    });

    const result = await login("12345678901", "password");
    const [url, payload] = postMock.mock.calls.at(-1)!;

    expect(url).toBe("https://prd.mhrs.gov.tr/api/vatandas/login");
    expect(payload).toEqual({
      kullaniciAdi: "12345678901",
      parola: "password",
      islemKanali: "VATANDAS_WEB",
      girisTipi: "PAROLA",
    });
    expect(result.data.jwt).toBe("token123");
  });

  it("preserves the selected gender and date range in the search payload", async () => {
    postMock.mockResolvedValueOnce({ data: { data: { hastane: [] } } });

    await searchAppointments(
      "Bearer token",
      34,
      1,
      "K",
      100,
      "2023-01-01",
      "2023-01-05"
    );

    const [url, payload] = postMock.mock.calls.at(-1)!;
    expect(url).toContain("slot-sorgulama/arama");
    expect(payload).toMatchObject({
      mhrsIlId: 34,
      cinsiyet: "K",
      baslangicZamani: "2023-01-01",
      bitisZamani: "2023-01-05",
    });
  });

  it("passes the selected gender to doctor slot searches", async () => {
    postMock.mockResolvedValueOnce({ data: { data: [] } });

    await searchDoctors("Bearer token", 34, "E", 100, 200, 300);

    const [, payload] = postMock.mock.calls.at(-1)!;
    expect(payload).toMatchObject({
      cinsiyet: "E",
      mhrsIlId: 34,
      mhrsKurumId: 200,
      mhrsHekimId: 300,
    });
  });
});
