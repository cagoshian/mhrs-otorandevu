import * as fs from "fs";
import * as path from "path";
import moment from "moment";
import type { Hospital } from "./api";
import type { AvailableDoctorInfo } from "./types";

const LOG_DIR = "logs";

/**
 * Ensure logs directory exists
 */
function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

/**
 * Get current log file path
 */
function getLogFilePath(): string {
  const timestamp = moment().format("YYYYMMDD");
  return path.join(LOG_DIR, `available_${timestamp}.csv`);
}

/**
 * Write CSV header if file doesn't exist
 */
function ensureCsvHeader(filePath: string): void {
  if (!fs.existsSync(filePath)) {
    const header = "timestamp,doctor_id,doctor_name,hospital_id,hospital_name,location,appointment_date\n";
    fs.writeFileSync(filePath, header);
  }
}

/**
 * Log available doctors to CSV file
 */
export function logAvailableDoctors(hospitals: Hospital[]): void {
  if (hospitals.length === 0) return;

  ensureLogDir();
  const filePath = getLogFilePath();
  ensureCsvHeader(filePath);

  const timestamp = moment().format("YYYY-MM-DD HH:mm:ss");
  const lines: string[] = [];

  for (const hospital of hospitals) {
    const doctorName = `${hospital.hekim.ad} ${hospital.hekim.soyad}`.replace(/,/g, ";");
    const hospitalName = hospital.kurum.kurumAdi.replace(/,/g, ";");
    const location = `${hospital.kurum.ilAdi || ""}-${hospital.kurum.ilceAdi || ""}`.replace(/,/g, ";");
    const appointmentDate = moment(hospital.baslangicZamani).format("YYYY-MM-DD HH:mm");

    const line = [
      timestamp,
      hospital.hekim.mhrsHekimId,
      doctorName,
      hospital.kurum.mhrsKurumId,
      hospitalName,
      location,
      appointmentDate
    ].join(",");

    lines.push(line);
  }

  fs.appendFileSync(filePath, lines.join("\n") + "\n");
  console.log(`📝 [LOG] ${hospitals.length} kayıt ${filePath} dosyasına yazıldı`);
}

/**
 * Convert to AvailableDoctorInfo array
 */
export function toAvailableDoctorInfo(hospitals: Hospital[]): AvailableDoctorInfo[] {
  const timestamp = moment().format("YYYY-MM-DD HH:mm:ss");

  return hospitals.map((hospital) => ({
    timestamp,
    doctorName: `${hospital.hekim.ad} ${hospital.hekim.soyad}`,
    doctorId: hospital.hekim.mhrsHekimId,
    hospital: hospital.kurum.kurumAdi,
    hospitalId: hospital.kurum.mhrsKurumId,
    location: `${hospital.kurum.ilAdi || ""}-${hospital.kurum.ilceAdi || ""}`,
    appointmentDate: moment(hospital.baslangicZamani).format("YYYY-MM-DD HH:mm")
  }));
}
