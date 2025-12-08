import moment from "moment";
import type { Hospital, HospitalOption, DoctorOption } from "./api";

/**
 * Display hospitals with numbers for selection
 */
export function displayHospitals(hospitals: HospitalOption[]): HospitalOption[] {
  console.log("\n╔════════════════════════════════════════════════════════════╗");
  console.log("║              🏥 UYGUN HASTANELER                            ║");
  console.log("╠════════════════════════════════════════════════════════════╣");

  const flatList: HospitalOption[] = [];
  let index = 1;

  for (const hospital of hospitals) {
    console.log(`║ ${index.toString().padStart(2)}. ${hospital.text}`);
    flatList.push(hospital);
    index++;

    if (hospital.children && hospital.children.length > 0) {
      for (const child of hospital.children) {
        console.log(`║ ${index.toString().padStart(2)}.   └─ ${child.text}`);
        flatList.push(child);
        index++;
      }
    }
  }

  console.log("╚════════════════════════════════════════════════════════════╝");
  return flatList;
}

/**
 * Display doctors with availability flags
 */
export function displayDoctorsWithAvailability(
  doctors: DoctorOption[],
  availableDoctorIds: Set<number>
): void {
  console.log("\n╔════════════════════════════════════════════════════════════╗");
  console.log("║              🩺 HEKİMLER                                    ║");
  console.log("╠════════════════════════════════════════════════════════════╣");

  doctors.forEach((doctor, index) => {
    const hasAppointment = availableDoctorIds.has(doctor.value);
    const flag = hasAppointment ? "✅" : "⏳";
    const status = hasAppointment ? "(Randevu Var)" : "(Beklemede)";
    console.log(`║ ${(index + 1).toString().padStart(2)}. ${flag} Dr. ${doctor.text} ${status}`);
  });

  console.log("╠════════════════════════════════════════════════════════════╣");
  console.log("║ ✅ = Şu anda randevu mevcut  ⏳ = Bekleniyor               ║");
  console.log("╚════════════════════════════════════════════════════════════╝");
}

/**
 * Display currently available appointments (compact)
 */
export function displayAvailableAppointments(hospitals: Hospital[]): void {
  if (hospitals.length === 0) return;

  console.log("\n┌─────────────── ✅ ŞU ANDA UYGUN RANDEVULAR ───────────────┐");
  hospitals.forEach((hospital) => {
    const date = moment(hospital.baslangicZamani).format("DD.MM HH:mm");
    const hospitalName = hospital.kurum.kurumAdi.length > 25
      ? hospital.kurum.kurumAdi.substring(0, 25) + "..."
      : hospital.kurum.kurumAdi;
    console.log(`│ Dr. ${hospital.hekim.ad} ${hospital.hekim.soyad} - ${date} - ${hospitalName}`);
  });
  console.log("└────────────────────────────────────────────────────────────┘");
}

/**
 * Display search status
 */
export function displaySearchStatus(attemptCount: number, message: string, isError: boolean = false): void {
  const prefix = isError ? "❌" : "⏳";
  console.log(`${prefix} ${message} - ${attemptCount}. deneme`);
}

/**
 * Display success message for booked appointment
 */
export function displayBookingSuccess(
  doctorName: string,
  hospitalName: string,
  location: string,
  dateTime: string
): void {
  console.log(`\n✅ Randevu alındı!`);
  console.log(`📋 Hekim: Dr. ${doctorName}`);
  console.log(`🏥 Kurum: ${hospitalName} (${location})`);
  console.log(`📅 Tarih: ${dateTime}`);
}

/**
 * Display debug mode booking info
 */
export function displayDebugBooking(
  doctorName: string,
  hospitalName: string,
  location: string,
  slotId: number,
  time: string
): void {
  console.log(`\n🔧 [DEBUG] Randevu oluşturulabilirdi ama DEBUG modu aktif!`);
  console.log(`📋 Hekim: Dr. ${doctorName}`);
  console.log(`🏥 Kurum: ${hospitalName} (${location})`);
  console.log(`📅 Slot ID: ${slotId}`);
  console.log(`⏰ Zaman: ${time}`);
  console.log(`\n⚠️  Gerçek randevu için .env'de DEBUG=false yapın.\n`);
}
