import axios from "axios";

// Debug mode configuration
const DEBUG = process.env.DEBUG === "true";

if (DEBUG) {
  console.log("[DEBUG] Debug mode enabled - API requests/responses will be logged");
  
  // Request interceptor
  axios.interceptors.request.use(
    (config) => {
      console.log("\n[DEBUG] ➡️  REQUEST");
      console.log(`[DEBUG] Method: ${config.method?.toUpperCase()}`);
      console.log(`[DEBUG] URL: ${config.url}`);
      if (config.data) {
        try {
          const data = typeof config.data === "string" ? JSON.parse(config.data) : config.data;
          // Mask sensitive data
          const maskedData = { ...data };
          if (maskedData.parola) maskedData.parola = "***MASKED***";
          if (maskedData.kullaniciAdi) maskedData.kullaniciAdi = maskedData.kullaniciAdi.slice(0, 3) + "***";
          console.log(`[DEBUG] Body: ${JSON.stringify(maskedData, null, 2)}`);
        } catch {
          console.log(`[DEBUG] Body: ${config.data}`);
        }
      }
      return config;
    },
    (error) => {
      console.log("[DEBUG] ❌ REQUEST ERROR:", error.message);
      return Promise.reject(error);
    }
  );

  // Response interceptor
  axios.interceptors.response.use(
    (response) => {
      console.log("\n[DEBUG] ⬅️  RESPONSE");
      console.log(`[DEBUG] Status: ${response.status} ${response.statusText}`);
      console.log(`[DEBUG] URL: ${response.config.url}`);
      // Log response data (truncated for large responses)
      const dataStr = JSON.stringify(response.data, null, 2);
      if (dataStr.length > 500) {
        console.log(`[DEBUG] Data (truncated): ${dataStr.slice(0, 500)}...`);
      } else {
        console.log(`[DEBUG] Data: ${dataStr}`);
      }
      return response;
    },
    (error) => {
      console.log("\n[DEBUG] ❌ RESPONSE ERROR");
      console.log(`[DEBUG] Status: ${error.response?.status || "N/A"}`);
      console.log(`[DEBUG] Message: ${error.message}`);
      if (error.response?.data) {
        console.log(`[DEBUG] Error Data: ${JSON.stringify(error.response.data, null, 2)}`);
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

// Interfaces for API Responses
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
  // Add other fields as needed
}

interface AppointmentsResponse {
  aktifRandevuDtoList: Appointment[];
}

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

interface SearchResponse {
  hastane: Hospital[];
}

interface Slot {
  id: number;
  fkCetvelId: number;
  baslangicZamani: string;
  bitisZamani: string;
  bos: boolean;
  slot: Slot; // Nested slot object structure seems to be what was used
}

interface DoctorSlot {
  muayeneYeriSlotList: {
    saatSlotList: {
      bos: boolean;
      slotList: Record<string, Slot>;
    }[];
  }[];
}

interface DoctorData {
  kalanKullanim: number;
  hekimSlotList: DoctorSlot[];
}

interface AppointmentResponse {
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

export async function login(tckimlik: string, sifre: string): Promise<LoginResponse> {
  const data = JSON.stringify({
    kullaniciAdi: tckimlik,
    parola: sifre,
    islemKanali: "VATANDAS_WEB",
    girisTipi: "PAROLA",
  });

  const config = {
    headers: {
      "Content-Type": "application/json",
    },
  };

  const response = await axios.post<LoginResponse>(
    "https://prd.mhrs.gov.tr/api/vatandas/login",
    data,
    config
  );
  return response.data;
}

export async function getUserAppointments(token: string): Promise<AppointmentsResponse> {
  const config = {
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
  };

  const response = await axios.get<{ data: AppointmentsResponse }>(
    "https://prd.mhrs.gov.tr/api/kurum/randevu/randevu-gecmisi",
    config
  );
  return response.data.data;
}

export async function getCities(token: string): Promise<City[]> {
  const config = {
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
  };

  const response = await axios.get<City[]>(
    "https://prd.mhrs.gov.tr/api/yonetim/genel/il/selectinput-tree",
    config
  );
  return response.data;
}

export async function getDistricts(token: string, cityPlate: number): Promise<District[]> {
  const config = {
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
  };

  const response = await axios.get<District[]>(
    `https://prd.mhrs.gov.tr/api/yonetim/genel/ilce/selectinput/${cityPlate}`,
    config
  );
  return response.data;
}

export async function getClinics(
  token: string,
  cityPlate: number,
  districtId: number
): Promise<Clinic[]> {
  const config = {
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
  };

  const response = await axios.get<{ data: Clinic[] }>(
    `https://prd.mhrs.gov.tr/api/kurum/kurum/kurum-klinik/il/${cityPlate}/ilce/${districtId}/kurum/-1/aksiyon/200/select-input`,
    config
  );
  return response.data.data;
}

export interface HospitalOption {
  value: number;
  text: string;
  children: HospitalOption[];
}

export async function getHospitals(
  token: string,
  cityPlate: number,
  districtId: number,
  clinicId: number
): Promise<HospitalOption[]> {
  const config = {
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
  };

  const response = await axios.get<{ data: HospitalOption[] }>(
    `https://prd.mhrs.gov.tr/api/kurum/kurum/kurum-klinik/il/${cityPlate}/ilce/${districtId}/kurum/-1/klinik/${clinicId}/ana-kurum/select-input`,
    config
  );
  return response.data.data;
}

export interface DoctorOption {
  value: number; // mhrsHekimId
  text: string;  // Doctor name
  children: DoctorOption[];
}

export async function getDoctorsList(
  token: string,
  hospitalId: number,
  clinicId: number
): Promise<DoctorOption[]> {
  const config = {
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
  };

  const response = await axios.get<{ data: DoctorOption[] }>(
    `https://prd.mhrs.gov.tr/api/kurum/hekim/hekim-klinik/hekim-select-input/anakurum/${hospitalId}/kurum/-1/klinik/${clinicId}`,
    config
  );
  return response.data.data;
}

export async function searchAppointments(
  token: string,
  cityPlate: number,
  districtId: number,
  gender: string,
  clinicId: number,
  startTime: string,
  endTime: string
): Promise<SearchResponse> {
  const data = JSON.stringify({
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
  });

  const config = {
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
  };

  const response = await axios.post<{ data: SearchResponse }>(
    "https://prd.mhrs.gov.tr/api/kurum-rss/randevu/slot-sorgulama/arama",
    data,
    config
  );
  return response.data.data;
}

export async function searchDoctors(
  token: string,
  cityPlate: number,
  gender: string,
  clinicId: number,
  institutionId: number,
  doctorId: number
): Promise<DoctorData[]> {
  const data = JSON.stringify({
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
  });

  const config = {
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
  };

  const response = await axios.post<{ data: DoctorData[] }>(
    "https://prd.mhrs.gov.tr/api/kurum-rss/randevu/slot-sorgulama/slot",
    data,
    config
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
  const data = JSON.stringify({
    fkSlotId: slotId,
    fkCetvelId: scheduleId,
    yenidogan: false,
    baslangicZamani: startTime,
    bitisZamani: endTime,
    randevuNotu: "",
  });

  const config = {
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
  };

  const response = await axios.post<{ data: AppointmentResponse }>(
    "https://prd.mhrs.gov.tr/api/kurum/randevu/randevu-ekle",
    data,
    config
  );
  return response.data.data;
}
