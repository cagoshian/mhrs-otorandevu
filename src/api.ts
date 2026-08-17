import axios from "axios";

const API_BASE_URL = "https://prd.mhrs.gov.tr/api";
const DEBUG = process.env.DEBUG === "true";
const SENSITIVE_DEBUG_KEY = /jwt|token|password|parola|sifre|authorization|tckimlik|kimlik|kullanici|username|userid/i;

type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Redact credentials and bearer tokens before anything reaches the console. */
export function redactDebugData(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactDebugData);
  }

  if (!isJsonObject(value)) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      SENSITIVE_DEBUG_KEY.test(key) ? "[REDACTED]" : redactDebugData(entry),
    ])
  );
}

function parseDebugValue(value: unknown): unknown {
  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function logDebugData(label: string, value: unknown): void {
  const parsed = parseDebugValue(value);
  const safeValue = typeof parsed === "string" ? "[REDACTED_TEXT]" : redactDebugData(parsed);
  const redacted = JSON.stringify(safeValue, null, 2) ?? "undefined";
  const suffix = redacted.length > 500 ? "..." : "";
  console.log(`${label}: ${redacted.slice(0, 500)}${suffix}`);
}

if (DEBUG) {
  console.log("[DEBUG] Debug mode enabled - API requests/responses will be logged");

  axios.interceptors.request.use(
    (config) => {
      console.log("\n[DEBUG] ➡️ REQUEST");
      console.log(`[DEBUG] Method: ${config.method?.toUpperCase()}`);
      console.log(`[DEBUG] URL: ${config.url}`);
      if (config.data !== undefined) {
        logDebugData("[DEBUG] Body", config.data);
      }
      return config;
    },
    (error: unknown) => {
      console.log("[DEBUG] ❌ REQUEST ERROR:", error instanceof Error ? error.message : error);
      return Promise.reject(error);
    }
  );

  axios.interceptors.response.use(
    (response) => {
      console.log("\n[DEBUG] ⬅️ RESPONSE");
      console.log(`[DEBUG] Status: ${response.status} ${response.statusText}`);
      console.log(`[DEBUG] URL: ${response.config.url}`);
      logDebugData("[DEBUG] Data", response.data);
      return response;
    },
    (error: unknown) => {
      console.log("\n[DEBUG] ❌ RESPONSE ERROR");
      if (axios.isAxiosError(error)) {
        console.log(`[DEBUG] Status: ${error.response?.status ?? "N/A"}`);
        console.log(`[DEBUG] Message: ${error.message}`);
        if (error.response?.data !== undefined) {
          logDebugData("[DEBUG] Error Data", error.response.data);
        }
      } else {
        console.log(`[DEBUG] Message: ${error instanceof Error ? error.message : error}`);
      }
      return Promise.reject(error);
    }
  );
}

const TURKISH_CHARS = "ğüşöçıİĞÜŞÖÇ";
const ENGLISH_CHARS = "gusociIGUSOC";
const charMap = new Map<string, string>();

for (let i = 0; i < TURKISH_CHARS.length; i++) {
  charMap.set(TURKISH_CHARS[i], ENGLISH_CHARS[i]);
}

export function simplifyString(sentence: string): string {
  let newStr = "";
  for (let i = 0; i < sentence.length; i++) {
    const char = sentence[i];
    newStr += charMap.has(char) ? charMap.get(char)! : char;
  }
  return newStr.toLowerCase().replace(/\s/g, "");
}

export type Gender = "E" | "K" | "F";

export interface City {
  value: number;
  text: string;
}

export interface District {
  value: number;
  text: string;
}

export interface Clinic {
  value: number;
  text: string;
}

export interface Hospital {
  baslangicZamani: string;
  kurum: {
    mhrsKurumId: number;
    kurumAdi: string;
    ilAdi: string;
    ilceAdi: string;
  };
  hekim: {
    mhrsHekimId: number;
    ad: string;
    soyad: string;
  };
}

export interface SearchResponse {
  hastane: Hospital[];
}

export interface AppointmentSlot {
  id: number;
  fkCetvelId: number;
  baslangicZamani: string;
  bitisZamani: string;
}

export interface SlotEntry {
  bos: boolean;
  slot: AppointmentSlot;
}

export interface DoctorHour {
  bos: boolean;
  slotList?: Record<string, SlotEntry> | SlotEntry[];
}

export interface DoctorSlot {
  muayeneYeriSlotList?: {
    saatSlotList?: DoctorHour[];
  }[];
}

export interface DoctorData {
  kalanKullanim: number;
  hekimSlotList?: DoctorSlot[];
}

export interface AppointmentResponse {
  hekim: {
    ad: string;
    soyad: string;
  };
  kurum: {
    kurumAdi: string;
    ilAdi: string;
    ilceAdi: string;
  };
  randevuBaslangicZamaniStr: {
    zaman: string;
  };
  randevuBitisZamaniStr: {
    saat: string;
  };
}

interface LoginResponse {
  data: {
    jwt: string;
    kullaniciAdi: string;
    kullaniciSoyadi: string;
  };
}

interface Appointment {
  mhrsKlinikAdi: string;
  randevuKayitDurumu: {
    val: number;
  };
}

interface AppointmentsResponse {
  aktifRandevuDtoList: Appointment[];
}

export interface HospitalOption {
  value: number;
  text: string;
  children: HospitalOption[];
}

export interface DoctorOption {
  value: number;
  text: string;
  children: DoctorOption[];
}

function publicConfig() {
  return {
    headers: {
      "Content-Type": "application/json",
    },
  };
}

function authConfig(token: string) {
  return {
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
  };
}

export async function login(tckimlik: string, sifre: string): Promise<LoginResponse> {
  const response = await axios.post<LoginResponse>(
    `${API_BASE_URL}/vatandas/login`,
    {
      kullaniciAdi: tckimlik,
      parola: sifre,
      islemKanali: "VATANDAS_WEB",
      girisTipi: "PAROLA",
    },
    publicConfig()
  );
  return response.data;
}

export async function getUserAppointments(token: string): Promise<AppointmentsResponse> {
  const response = await axios.get<{ data: AppointmentsResponse }>(
    `${API_BASE_URL}/kurum/randevu/randevu-gecmisi`,
    authConfig(token)
  );
  return response.data.data;
}

export async function getCities(token: string): Promise<City[]> {
  const response = await axios.get<City[]>(
    `${API_BASE_URL}/yonetim/genel/il/selectinput-tree`,
    authConfig(token)
  );
  return response.data;
}

export async function getDistricts(token: string, cityPlate: number): Promise<District[]> {
  const response = await axios.get<District[]>(
    `${API_BASE_URL}/yonetim/genel/ilce/selectinput/${cityPlate}`,
    authConfig(token)
  );
  return response.data;
}

export async function getClinics(
  token: string,
  cityPlate: number,
  districtId: number
): Promise<Clinic[]> {
  const response = await axios.get<{ data: Clinic[] }>(
    `${API_BASE_URL}/kurum/kurum/kurum-klinik/il/${cityPlate}/ilce/${districtId}/kurum/-1/aksiyon/200/select-input`,
    authConfig(token)
  );
  return response.data.data;
}

export async function getHospitals(
  token: string,
  cityPlate: number,
  districtId: number,
  clinicId: number
): Promise<HospitalOption[]> {
  const response = await axios.get<{ data: HospitalOption[] }>(
    `${API_BASE_URL}/kurum/kurum/kurum-klinik/il/${cityPlate}/ilce/${districtId}/kurum/-1/klinik/${clinicId}/ana-kurum/select-input`,
    authConfig(token)
  );
  return response.data.data;
}

export async function getDoctorsList(
  token: string,
  hospitalId: number,
  clinicId: number
): Promise<DoctorOption[]> {
  const response = await axios.get<{ data: DoctorOption[] }>(
    `${API_BASE_URL}/kurum/hekim/hekim-klinik/hekim-select-input/anakurum/${hospitalId}/kurum/-1/klinik/${clinicId}`,
    authConfig(token)
  );
  return response.data.data;
}

export async function searchAppointments(
  token: string,
  cityPlate: number,
  districtId: number,
  gender: Gender,
  clinicId: number,
  startTime: string,
  endTime: string
): Promise<SearchResponse> {
  const response = await axios.post<{ data: SearchResponse }>(
    `${API_BASE_URL}/kurum-rss/randevu/slot-sorgulama/arama`,
    {
      aksiyonId: "200",
      cinsiyet: gender,
      mhrsHekimId: -1,
      mhrsIlId: cityPlate,
      mhrsIlceId: districtId,
      mhrsKlinikId: clinicId,
      mhrsKurumId: -1,
      muayeneYeriId: -1,
      tumRandevular: false,
      ekRandevu: true,
      randevuZamaniList: [],
      baslangicZamani: startTime,
      bitisZamani: endTime,
    },
    authConfig(token)
  );
  return response.data.data;
}

export async function searchDoctors(
  token: string,
  cityPlate: number,
  gender: Gender,
  clinicId: number,
  institutionId: number,
  doctorId: number
): Promise<DoctorData[]> {
  const response = await axios.post<{ data: DoctorData[] }>(
    `${API_BASE_URL}/kurum-rss/randevu/slot-sorgulama/slot`,
    {
      aksiyonId: 200,
      mhrsHekimId: doctorId,
      mhrsIlId: cityPlate,
      mhrsKlinikId: clinicId,
      mhrsKurumId: institutionId,
      muayeneYeriId: -1,
      cinsiyet: gender,
      tumRandevular: false,
      ekRandevu: true,
      randevuZamaniList: [],
    },
    authConfig(token)
  );
  return response.data.data;
}

export async function bookAppointment(
  token: string,
  slotId: number,
  scheduleId: number,
  startTime: string,
  endTime: string
): Promise<AppointmentResponse> {
  const response = await axios.post<{ data: AppointmentResponse }>(
    `${API_BASE_URL}/kurum/randevu/randevu-ekle`,
    {
      fkSlotId: slotId,
      fkCetvelId: scheduleId,
      yenidogan: false,
      baslangicZamani: startTime,
      bitisZamani: endTime,
      randevuNotu: "",
    },
    authConfig(token)
  );
  return response.data.data;
}
