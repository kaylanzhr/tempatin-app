import "server-only";
import { wibDate, wibDayBounds, type PartnerReservation } from "@/lib/mitra/reservation-filters";

export function partnerReservationsDemoEnabled(env: { PARTNER_RESERVATIONS_DEMO?: string; NODE_ENV?: string; VERCEL_ENV?: string }) {
  return env.PARTNER_RESERVATIONS_DEMO === "true" && env.VERCEL_ENV !== "production" &&
    (env.NODE_ENV === "development" || env.VERCEL_ENV === "preview");
}

/** Pure fixtures, always scoped to the owned cafe; never inserted into Supabase. */
export function makePartnerReservationsDemo(cafeId: string, now = new Date()): PartnerReservation[] {
  const { start } = wibDayBounds(wibDate(now));
  const startMs = Date.parse(start);
  const names = ["Kayla Nazhirah", "Dimas Pratama", "Nisa Amalia", "Raka Putra", "Sari Lestari", "Bima Saputra", "Alya Putri", "Fajar Ramadhan", "Intan Permata", "Rizky Pratama", "Dewi Anggraini", "Arif Hidayat"];
  const statuses = ["checked_in", "confirmed", "confirmed", "pending_payment", "confirmed", "checked_in", "confirmed", "completed", "confirmed", "checked_in", "cancelled", "expired"];
  const hours = [14, 15, 16, 17, 17.5, 18, 18.5, 19, 19.5, 20, 20.5, 21];
  const parties = [2, 3, 1, 2, 4, 3, 2, 5, 1, 3, 2, 1];
  function make(index: number, offset = 0): PartnerReservation {
    const visitMs = startMs + offset * 86_400_000 + hours[index] * 3_600_000;
    const visitDate = wibDate(new Date(visitMs));
    return { id: `demo-${cafeId}-${visitDate}-${index + 1}`, cafeId,
      code: `TI-${visitDate.replaceAll("-", "").slice(2)}-${String(index + 1).padStart(3, "0")}`,
      customerName: names[index], startAt: new Date(visitMs).toISOString(), endAt: new Date(visitMs + 2 * 3_600_000).toISOString(),
      partySize: parties[index], status: offset === -1 && index === 0 ? "no_show" : statuses[index], isDemo: true };
  }
  return [...names.map((_, index) => make(index)), make(0, -1), make(1, -1), make(0, 1), make(1, 1)];
}
