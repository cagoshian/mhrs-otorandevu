import { describe, expect, it, mock, beforeEach } from "bun:test";
import axios from "axios";
import {
  simplifyString,
  login,
  searchAppointments,
} from "../src/api";

// Mock axios
mock.module("axios", () => ({
  default: {
    post: mock(() => Promise.resolve({ data: {} })),
    get: mock(() => Promise.resolve({ data: {} })),
  },
}));

describe("API Utils", () => {
  describe("simplifyString", () => {
    it("should simplify string correctly", () => {
      const input = "İstanbul Büyükşehir";
      const expected = "istanbulbuyuksehir";
      expect(simplifyString(input)).toBe(expected);
    });

    it("should handle mixed case and special characters", () => {
      const input = "ÇğŞ üÖ Iİ";
      const expected = "cgsuoii";
      expect(simplifyString(input)).toBe(expected);
    });
  });

  describe("API Calls", () => {
    beforeEach(() => {
        // specific mock implementations can be reset or redefined here if needed
    });

    it("login should call correct endpoint", async () => {
      const postMock = axios.post as unknown as ReturnType<typeof mock>;
      postMock.mockResolvedValueOnce({
        data: {
          data: { jwt: "token123", kullaniciAdi: "Test", kullaniciSoyadi: "User" },
        },
      });

      const result = await login("12345678901", "password");

      expect(postMock).toHaveBeenCalledTimes(1);
      expect(postMock.mock.calls[0][0]).toBe("https://prd.mhrs.gov.tr/api/vatandas/login");
      expect(JSON.parse(postMock.mock.calls[0][1])).toEqual({
        kullaniciAdi: "12345678901",
        parola: "password",
        islemKanali: "VATANDAS_WEB",
        girisTipi: "PAROLA",
      });
      expect(result.data.jwt).toBe("token123");
    });

    it("searchAppointments should structure payload correctly", async () => {
        const postMock = axios.post as unknown as ReturnType<typeof mock>;
        postMock.mockResolvedValueOnce({
            data: { data: { hastane: [] } }
        });

        await searchAppointments(
            "Bearer token",
            34,
            1,
            "E",
            100,
            "2023-01-01",
            "2023-01-05"
        );

        expect(postMock).toHaveBeenCalled();
        const calledUrl = postMock.mock.calls[1][0]; // 0 was login, 1 is search
        const calledPayload = JSON.parse(postMock.mock.calls[1][1]);
        
        expect(calledUrl).toContain("slot-sorgulama/arama");
        expect(calledPayload.mhrsIlId).toBe(34);
        expect(calledPayload.cinsiyet).toBe("E");
        expect(calledPayload.baslangicZamani).toBe("2023-01-01");
    });
  });
});
