import * as api from "./api";
import type { City, District, Clinic, Gender, Hospital } from "./api";
import { filterAppointmentsBySelection, getAvailableSlotEntries } from "./booking-utils";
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
  gender: Gender,
  clinic: Clinic,
  targetHospital: Hospital
): Promise<boolean> {
  try {
    const doctorData = await api.searchDoctors(
      token,
      city.value,
      gender,
      clinic.value,
      targetHospital.kurum.mhrsKurumId,
      targetHospital.hekim.mhrsHekimId
    );

    const availableDoctors = doctorData.filter((doc) => doc.kalanKullanim > 0);

    if (availableDoctors.length === 0) return false;

    for (const doctor of availableDoctors) {
      const availableSlots = getAvailableSlotEntries(doctor);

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
  gender: Gender,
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
      gender,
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
    let sortedHospitals = [...appointmentData.hastane].sort(
      (a, b) =>
        new Date(a.baslangicZamani).getTime() -
        new Date(b.baslangicZamani).getTime()
    );

    // Log to CSV if enabled
    if (isCsvLoggingEnabled()) {
      logAvailableDoctors(sortedHospitals);
    }

    const selection = filterAppointmentsBySelection(
      sortedHospitals,
      selectedHospitalId,
      selectedDoctorId
    );

    if (selection.failure === "hospital") {
      attemptCount++;
      displaySearchStatus(attemptCount, "Seçilen hastane için randevu yok (bekleniyor...)");
      return false;
    }

    if (selection.failure === "doctor") {
      attemptCount++;
      displaySearchStatus(attemptCount, "Seçilen hekim için randevu yok (bekleniyor...)");
      return false;
    }

    sortedHospitals = selection.hospitals;
    // Show only appointments that satisfy the user's explicit selection.
    displayAvailableAppointments(sortedHospitals);
    if (selectedDoctorId !== null) {
      console.log(`📌 Seçilen hekim için randevu bulundu!`);
    }

    // Book the appointment
    const targetHospital = sortedHospitals[0];
    console.log(`\n📌 Randevu alınıyor: Dr. ${targetHospital.hekim.ad} ${targetHospital.hekim.soyad}`);

    const booked = await bookDoctorSlot(token, city, gender, clinic, targetHospital);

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
