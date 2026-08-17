import { describe, expect, it } from "bun:test";
import { filterAppointmentsBySelection, getAvailableSlotEntries } from "../src/booking-utils";
import type { DoctorData, Hospital } from "../src/api";

const slot = {
  id: 42,
  fkCetvelId: 7,
  baslangicZamani: "2026-08-17 09:00:00",
  bitisZamani: "2026-08-17 09:10:00",
};

function hospital(hospitalId: number, doctorId: number): Hospital {
  return {
    baslangicZamani: slot.baslangicZamani,
    kurum: {
      mhrsKurumId: hospitalId,
      kurumAdi: `Hospital ${hospitalId}`,
      ilAdi: "Antalya",
      ilceAdi: "Muratpaşa",
    },
    hekim: {
      mhrsHekimId: doctorId,
      ad: "Test",
      soyad: "Doctor",
    },
  };
}

describe("booking selection helpers", () => {
  it("extracts available slots from keyed and array slot lists", () => {
    const doctor: DoctorData = {
      kalanKullanim: 1,
      hekimSlotList: [
        {
          muayeneYeriSlotList: [
            {
              saatSlotList: [
                { bos: false, slotList: { first: { bos: true, slot } } },
                {
                  bos: true,
                  slotList: [
                    { bos: false, slot },
                    { bos: true, slot: { ...slot, id: 43 } },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    expect(getAvailableSlotEntries(doctor).map((entry) => entry.slot.id)).toEqual([43]);
  });

  it("does not widen a selected hospital or doctor to other results", () => {
    const appointments = [hospital(1, 10), hospital(2, 20)];

    expect(filterAppointmentsBySelection(appointments, 1, null)).toEqual({
      hospitals: [appointments[0]],
      failure: null,
    });
    expect(filterAppointmentsBySelection(appointments, 3, null)).toEqual({
      hospitals: [],
      failure: "hospital",
    });
    expect(filterAppointmentsBySelection(appointments, 1, 20)).toEqual({
      hospitals: [],
      failure: "doctor",
    });
  });
});
