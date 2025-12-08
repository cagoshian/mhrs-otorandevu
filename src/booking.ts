import * as api from "./api";
import type { City, District, Clinic, Hospital } from "./api";
import { isDebugMode, isCsvLoggingEnabled } from "./config";
import { displayAvailableAppointments, displayBookingSuccess, displayDebugBooking, displaySearchStatus } from "./display";
import { logAvailableDoctors } from "./logger";

let attemptCount = 0;

/**
 * Book a specific doctor slot
 */
export async function bookDoctorSlot(
  token: string,
  city: City,
  clinic: Clinic,
  targetHospital: Hospital
): Promise<boolean> {
  try {
    const doctorData = await api.searchDoctors(
      token,
      city.value,
      "F",
      clinic.value,
      targetHospital.kurum.mhrsKurumId,
      targetHospital.hekim.mhrsHekimId
    );

    const availableDoctors = doctorData.filter((doc) => doc.kalanKullanim > 0);

    if (availableDoctors.length === 0) return false;

    for (const doctor of availableDoctors) {
      if (!doctor.hekimSlotList?.[0]?.muayeneYeriSlotList?.[0]?.saatSlotList) continue;

      const hours = doctor.hekimSlotList[0].muayeneYeriSlotList[0].saatSlotList.filter(
        (h) => h.bos === true
      );

      const slotList: Array<{ bos: boolean; slot: { id: number; fkCetvelId: number; baslangicZamani: string; bitisZamani: string } }> = [];

      for (const hour of hours) {
        if (hour.slotList) {
          for (const s of Object.values(hour.slotList || {})) {
            slotList.push(s as typeof slotList[number]);
          }
        }
      }

      const availableSlots = slotList.filter((a) => a.bos === true);

      if (availableSlots.length > 0) {
        const slotToTake = availableSlots[0].slot;
        const doctorName = `${targetHospital.hekim.ad} ${targetHospital.hekim.soyad}`;
        const location = `${targetHospital.kurum.ilAdi || "?"}-${targetHospital.kurum.ilceAdi || "?"}`;

        if (isDebugMode()) {
          displayDebugBooking(
            doctorName,
            targetHospital.kurum.kurumAdi,
            location,
            slotToTake.id,
            `${slotToTake.baslangicZamani} - ${slotToTake.bitisZamani}`
          );
          return true;
        }

        const bookingResponse = await api.bookAppointment(
          token,
          slotToTake.id,
          slotToTake.fkCetvelId,
          slotToTake.baslangicZamani,
          slotToTake.bitisZamani
        );

        displayBookingSuccess(
          `${bookingResponse.hekim.ad} ${bookingResponse.hekim.soyad}`,
          bookingResponse.kurum.kurumAdi,
          `${bookingResponse.kurum.ilAdi}-${bookingResponse.kurum.ilceAdi}`,
          `${bookingResponse.randevuBaslangicZamaniStr.zaman} - ${bookingResponse.randevuBitisZamaniStr.saat}`
        );
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Check for appointments and book if available
 */
export async function checkAndBook(
  token: string,
  city: City,
  district: District | "f",
  clinic: Clinic,
  startDate: string,
  endDate: string,
  selectedHospitalId: number | null,
  selectedDoctorId: number | null
): Promise<boolean> {
  try {
    // Check for existing appointments
    const appointments = await api.getUserAppointments(token);
    const existingAppointment = appointments.aktifRandevuDtoList.some(
      (a) => a.mhrsKlinikAdi === clinic.text && a.randevuKayitDurumu.val !== 4
    );

    if (existingAppointment) {
      console.log("Zaten bu klinikte bir randevunuz var, sistem durduruldu.");
      return true; // Exit loop
    }

    // Search for available appointments
    const appointmentData = await api.searchAppointments(
      token,
      city.value,
      district === "f" ? -1 : district.value,
      "F",
      clinic.value,
      startDate,
      endDate
    );

    if (!appointmentData.hastane || appointmentData.hastane.length === 0) {
      attemptCount++;
      displaySearchStatus(attemptCount, "Randevu bulunamadı", true);
      return false;
    }

    // Sort by earliest available time
    let sortedHospitals = appointmentData.hastane.sort(
      (a, b) =>
        new Date(a.baslangicZamani).getTime() -
        new Date(b.baslangicZamani).getTime()
    );

    // Log to CSV if enabled
    if (isCsvLoggingEnabled()) {
      logAvailableDoctors(sortedHospitals);
    }

    // Always show currently available doctors
    displayAvailableAppointments(sortedHospitals);

    // Filter by selected hospital
    if (selectedHospitalId !== null) {
      const filtered = sortedHospitals.filter(
        (h) => h.kurum.mhrsKurumId === selectedHospitalId
      );
      if (filtered.length > 0) {
        sortedHospitals = filtered;
      }
    }

    // Filter by selected doctor
    if (selectedDoctorId !== null) {
      const filtered = sortedHospitals.filter(
        (h) => h.hekim.mhrsHekimId === selectedDoctorId
      );
      if (filtered.length > 0) {
        sortedHospitals = filtered;
        console.log(`📌 Seçilen hekim için randevu bulundu!`);
      } else {
        attemptCount++;
        displaySearchStatus(attemptCount, "Seçilen hekim için randevu yok (bekleniyor...)");
        return false;
      }
    }

    // Book the appointment
    const targetHospital = sortedHospitals[0];
    console.log(`\n📌 Randevu alınıyor: Dr. ${targetHospital.hekim.ad} ${targetHospital.hekim.soyad}`);

    const booked = await bookDoctorSlot(token, city, clinic, targetHospital);

    if (booked) {
      return true; // Exit loop
    }

    attemptCount++;
    displaySearchStatus(attemptCount, "Hekim bulundu, fakat uygun randevu bulunamadı");
    return false;
  } catch (err: unknown) {
    const error = err as { response?: { data?: { errors?: Array<{ kodu: string }> } }; message?: string };
    if (error.response?.data?.errors?.[0]?.kodu === "RND4010") {
      attemptCount++;
      displaySearchStatus(attemptCount, "Randevu bulunamadı", true);
    } else {
      console.error("Randevu kontrolü sırasında hata:", error.message);
    }
    return false;
  }
}

/**
 * Reset attempt counter
 */
export function resetAttemptCount(): void {
  attemptCount = 0;
}

/**
 * Get current attempt count
 */
export function getAttemptCount(): number {
  return attemptCount;
}
