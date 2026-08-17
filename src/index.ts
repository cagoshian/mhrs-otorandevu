import moment from "moment";
import "moment/locale/tr";
import * as api from "./api";
import { getEnvOrPrompt, getEnvOrPromptWithRetry, parseDate, validateGender, validateNumberInRange, isDebugMode } from "./config";
import { displayHospitals, displayDoctorsWithAvailability } from "./display";
import { checkAndBook } from "./booking";
import type { District } from "./api";

// Set locale globally
moment.locale("tr");

async function main() {
  try {
    console.log("🏥 MHRS Randevu Botu Başlatılıyor...\n");

    if (isDebugMode()) {
      console.log("🔧 [DEBUG] Debug modu aktif - randevu oluşturulmayacak\n");
    }

    // Login
    const tckimlik = getEnvOrPrompt("TC_KIMLIK", "TC Kimlik Numarası: ");
    const sifre = getEnvOrPrompt("SIFRE", "Şifre: ");

    const loginResp = await api.login(tckimlik, sifre);
    console.log(`✅ ${loginResp.data.kullaniciAdi} ${loginResp.data.kullaniciSoyadi} adına giriş başarılı\n`);
    const token = `Bearer ${loginResp.data.jwt}`;

    // Get cities
    const cities = await api.getCities(token);

    const city = getEnvOrPromptWithRetry(
      "CITY",
      "Randevu istediğiniz ilin adı veya plakası: ",
      (input) => {
        const simplified = api.simplifyString(input);
        const found = cities.find((a) =>
          !isNaN(Number(simplified))
            ? a.value === Number(simplified)
            : api.simplifyString(a.text).includes(simplified)
        );
        return found || null;
      },
      "Belirtilen il bulunamadı"
    );

    if (!city) {
      process.exit(0);
    }
    console.log(`Seçilen il: ${city.value} plaka kodlu ${city.text}`);

    // Get district once, with retry support for both prompts and environment values.
    const districts = await api.getDistricts(token, city.value);
    const district = getEnvOrPromptWithRetry(
      "DISTRICT",
      "Randevu istediğiniz ilçenin adı (fark etmez için F): ",
      (input) => {
        if (api.simplifyString(input) === "f") return "f" as const;
        const found = districts.find((a) =>
          api.simplifyString(a.text).includes(api.simplifyString(input))
        );
        return found || null;
      },
      "Belirtilen ilçe bulunamadı"
    );

    if (!district) {
      process.exit(0);
    }
    if (district !== "f") {
      console.log(`Seçilen ilçe: ${district.value} ID'li ${district.text}`);
    } else {
      console.log("Seçilen ilçe: Fark etmez");
    }

    // Get clinics
    const clinics = await api.getClinics(
      token,
      city.value,
      district === "f" ? -1 : district.value
    );

    const clinic = getEnvOrPromptWithRetry(
      "CLINIC",
      "Randevu istediğiniz kliniğin adı: ",
      (input) => {
        const simplified = api.simplifyString(input);
        const found =
          clinics.find((a) => api.simplifyString(a.text) === simplified) ||
          clinics.find((a) => api.simplifyString(a.text).includes(simplified));
        return found || null;
      },
      "Belirtilen klinik bulunamadı"
    );

    if (!clinic) {
      process.exit(0);
    }
    console.log(`Seçilen klinik: ${clinic.value} ID'li ${clinic.text}`);

    const gender = getEnvOrPromptWithRetry(
      "GENDER",
      "İstediğiniz cinsiyet (E=Erkek, K=Kadın, F=Fark etmez; boş=F): ",
      validateGender,
      "Geçersiz cinsiyet. E, K, F veya boş bırakın."
    );

    if (!gender) {
      process.exit(0);
    }
    console.log(
      `Seçilen cinsiyet: ${gender === "E" ? "Erkek" : gender === "K" ? "Kadın" : "Fark etmez"}`
    );

    // Date selection comes before doctor availability so the displayed flags use the selected range.
    console.log("\n📅 Tarih seçimi:");
    console.log("   - 'bugün' veya 'today' = bugün");
    console.log("   - '+N' = N gün sonra (örn: +15)");
    console.log("   - 'DD.MM.YYYY' = belirli tarih\n");

    const startDate = getEnvOrPromptWithRetry(
      "START_DATE",
      "Başlangıç tarihi (varsayılan: bugün): ",
      (input) => {
        if (!input || input.trim() === "") return moment().format("YYYY-MM-DD HH:mm:ss");
        return parseDate(input, false);
      },
      "Geçersiz tarih formatı"
    );

    if (!startDate) {
      process.exit(0);
    }

    const endDate = getEnvOrPromptWithRetry(
      "END_DATE",
      "Bitiş tarihi (varsayılan: +15 gün): ",
      (input) => {
        if (!input || input.trim() === "") return moment().add(15, "days").format("YYYY-MM-DD HH:mm:ss");
        return parseDate(input, true);
      },
      "Geçersiz tarih formatı"
    );

    if (!endDate) {
      process.exit(0);
    }

    console.log(`📆 Arama aralığı: ${moment(startDate).format("DD.MM.YYYY")} - ${moment(endDate).format("DD.MM.YYYY")}`);

    // Get hospitals for the clinic
    console.log("\n🏥 Hastaneler getiriliyor...\n");
    const hospitals = await api.getHospitals(
      token,
      city.value,
      district === "f" ? -1 : district.value,
      clinic.value
    );

    let selectedHospitalId: number | null = null;
    let selectedDoctorId: number | null = null;

    if (hospitals.length > 0) {
      const flatHospitals = displayHospitals(hospitals);

      const hospitalIndex = getEnvOrPromptWithRetry(
        "HOSPITAL_INDEX",
        "\nHastane seçin (numara, F = fark etmez): ",
        (input) => {
          if (input.toLowerCase() === "f") return 0; // 0 means any
          return validateNumberInRange(1, flatHospitals.length)(input);
        },
        `Geçersiz numara (1-${flatHospitals.length} arası olmalı)`
      );

      if (hospitalIndex === null) {
        process.exit(0);
      }

      if (hospitalIndex !== 0) {
        const selected = flatHospitals[hospitalIndex - 1];
        selectedHospitalId = selected.value;
        console.log(`✅ Seçilen hastane: ${selected.text}`);

        // Get doctors for this hospital
        console.log("\n🩺 Hekimler getiriliyor...\n");
        const doctors = await api.getDoctorsList(token, selectedHospitalId, clinic.value);

        if (doctors.length > 0) {
          // Check availability
          const appointmentsCheck = await api.searchAppointments(
            token,
            city.value,
            district === "f" ? -1 : district.value,
            gender,
            clinic.value,
            startDate,
            endDate
          );

          const availableDoctorIds = new Set<number>();
          if (appointmentsCheck.hastane) {
            for (const h of appointmentsCheck.hastane) {
              if (h.kurum.mhrsKurumId === selectedHospitalId) {
                availableDoctorIds.add(h.hekim.mhrsHekimId);
              }
            }
          }

          displayDoctorsWithAvailability(doctors, availableDoctorIds);

          const doctorIndex = getEnvOrPromptWithRetry(
            "DOCTOR_INDEX",
            "\nHekim seçin (numara, F = ilk uygun): ",
            (input) => {
              if (input.toLowerCase() === "f") return 0;
              return validateNumberInRange(1, doctors.length)(input);
            },
            `Geçersiz numara (1-${doctors.length} arası olmalı)`
          );

          if (doctorIndex === null) {
            process.exit(0);
          }

          if (doctorIndex !== 0) {
            const selectedDoctor = doctors[doctorIndex - 1];
            selectedDoctorId = selectedDoctor.value;
            const hasAppt = availableDoctorIds.has(selectedDoctorId);
            console.log(`✅ Seçilen hekim: Dr. ${selectedDoctor.text} ${hasAppt ? "(✅ Randevu mevcut)" : "(⏳ Beklenecek)"}`);
          }
        }
      } else {
        console.log("Tüm hastanelerde aranacak.");
      }
    }

    // Check interval
    const intervalMinutes = getEnvOrPromptWithRetry(
      "CHECK_INTERVAL",
      "Kontrol sıklığı (1-30 dakika): ",
      validateNumberInRange(1, 30),
      "Geçersiz değer (1-30 arası olmalı)"
    );

    if (!intervalMinutes) {
      process.exit(0);
    }

    console.log(`\n🚀 Başladı! Her ${intervalMinutes} dakikada bir kontrol edilecek...\n`);

    // Main loop
    const controlLoop = async () => {
      const shouldExit = await checkAndBook(
        token,
        city,
        district,
        gender,
        clinic,
        startDate,
        endDate,
        selectedHospitalId,
        selectedDoctorId
      );

      if (shouldExit) {
        process.exit(0);
      }

      setTimeout(controlLoop, intervalMinutes * 60000);
    };

    controlLoop();
  } catch (error: unknown) {
    const err = error as { message?: string };
    console.error("❌ Uygulama başlatılırken hata:", err.message);
    process.exit(1);
  }
}

main();
