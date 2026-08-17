import type { DoctorData, Hospital, SlotEntry } from "./api";

export type AppointmentFilterFailure = "hospital" | "doctor";

/**
 * Return bookable slots from the nested MHRS doctor response.
 * The API has returned both arrays and keyed objects for slotList over time.
 */
export function getAvailableSlotEntries(doctor: DoctorData): SlotEntry[] {
  const hours = doctor.hekimSlotList?.flatMap((schedule) =>
    schedule.muayeneYeriSlotList?.flatMap((location) => location.saatSlotList ?? []) ?? []
  ) ?? [];

  return hours
    .filter((hour) => hour.bos === true)
    .flatMap((hour) => {
      const entries = Array.isArray(hour.slotList)
        ? hour.slotList
        : Object.values(hour.slotList ?? {});

      return entries.filter((entry) => entry.bos === true && entry.slot);
    });
}

/** Apply explicit hospital and doctor selections without silently widening the search. */
export function filterAppointmentsBySelection(
  hospitals: Hospital[],
  selectedHospitalId: number | null,
  selectedDoctorId: number | null
): { hospitals: Hospital[]; failure: AppointmentFilterFailure | null } {
  let filtered = hospitals;

  if (selectedHospitalId !== null) {
    filtered = filtered.filter((hospital) => hospital.kurum.mhrsKurumId === selectedHospitalId);
    if (filtered.length === 0) {
      return { hospitals: [], failure: "hospital" };
    }
  }

  if (selectedDoctorId !== null) {
    filtered = filtered.filter((hospital) => hospital.hekim.mhrsHekimId === selectedDoctorId);
    if (filtered.length === 0) {
      return { hospitals: [], failure: "doctor" };
    }
  }

  return { hospitals: filtered, failure: null };
}
