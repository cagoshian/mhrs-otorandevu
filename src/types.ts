import type { Hospital, HospitalOption, DoctorOption } from "./api";

// Re-export API types
export type { City, District, Clinic, Hospital, HospitalOption, DoctorOption } from "./api";

// Selection state
export interface SelectionState {
  city: { value: number; text: string } | null;
  district: { value: number; text: string } | "f" | null;
  clinic: { value: number; text: string } | null;
  hospital: HospitalOption | null;
  doctor: DoctorOption | null;
  startDate: string;
  endDate: string;
  checkInterval: number;
}

// Available doctor info for logging
export interface AvailableDoctorInfo {
  timestamp: string;
  doctorName: string;
  doctorId: number;
  hospital: string;
  hospitalId: number;
  location: string;
  appointmentDate: string;
}
