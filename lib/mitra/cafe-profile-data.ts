import "server-only";

import { getDemoPlaceById, demoPlaceFilterOptions } from "@/lib/demo-place-search";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type CafeProfileOption = { id: string; name: string };
export type CafeProfileValues = {
  id: string;
  name: string;
  address: string;
  description: string;
  mapsUrl: string;
  photoUrl: string;
  openTime: string;
  closeTime: string;
  selectedFacilityIds: string[];
};

export type MitraCafeProfileData = {
  source: "supabase" | "simulation";
  cafe: CafeProfileValues | null;
  facilities: CafeProfileOption[];
  error: string | null;
};

const facilityOrder = ["Wi-Fi", "Colokan", "Musala", "Indoor", "Outdoor", "Smoking area"];

function displayFacilityName(name: string) {
  const normalized = name.trim().toLocaleLowerCase("id-ID");
  if (["wi-fi", "wifi"].includes(normalized)) return "Wi-Fi";
  if (["stop kontak", "colokan"].includes(normalized)) return "Colokan";
  if (["musholla", "mushola", "musala"].includes(normalized)) return "Musala";
  if (normalized.includes("indoor")) return "Indoor";
  if (normalized.includes("outdoor")) return "Outdoor";
  if (["smoking area", "area merokok"].includes(normalized)) return "Smoking area";
  return name;
}

function sortFacilities(facilities: CafeProfileOption[]) {
  return facilities.sort((a, b) => {
    const first = facilityOrder.indexOf(a.name);
    const second = facilityOrder.indexOf(b.name);
    return (first < 0 ? facilityOrder.length : first) - (second < 0 ? facilityOrder.length : second);
  });
}

function makeDemoProfile(): MitraCafeProfileData {
  const cafe = getDemoPlaceById("demo-kafe-nusa");
  if (!cafe) return { source: "simulation", cafe: null, facilities: [], error: "Data simulasi profil kafe tidak tersedia." };
  return {
    source: "simulation",
    cafe: {
      id: cafe.id,
      name: cafe.name,
      address: cafe.address,
      description: cafe.description,
      mapsUrl: cafe.mapsUrl ?? "",
      photoUrl: cafe.photoUrl ?? "",
      openTime: cafe.operatingHours.find((hours) => !hours.isClosed)?.openTime.slice(0, 5) ?? "08:00",
      closeTime: cafe.operatingHours.find((hours) => !hours.isClosed)?.closeTime.slice(0, 5) ?? "22:00",
      selectedFacilityIds: cafe.facilities.map((facility) => facility.id),
    },
    facilities: sortFacilities(demoPlaceFilterOptions.map(({ id, label }) => ({ id, name: displayFacilityName(label) }))),
    error: null,
  };
}

export async function getMitraCafeProfileData(): Promise<MitraCafeProfileData> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return makeDemoProfile();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { source: "supabase", cafe: null, facilities: [], error: "Sesi mitra tidak ditemukan. Silakan masuk kembali." };

  const { data: cafe, error: cafeError } = await supabase.from("cafes")
    .select("id,name,address,description,maps_url,photo_url")
    .eq("partner_id", user.id)
    .maybeSingle();
  if (cafeError) return { source: "supabase", cafe: null, facilities: [], error: "Profil kafe belum dapat dimuat. Coba muat ulang halaman." };
  if (!cafe) return { source: "supabase", cafe: null, facilities: [], error: null };

  const [facilityResult, cafeFacilityResult, hoursResult] = await Promise.all([
    supabase.from("facilities").select("id,name").eq("is_active", true),
    supabase.from("cafe_facilities").select("facility_id").eq("cafe_id", cafe.id),
    supabase.from("cafe_operating_hours").select("day_of_week,is_closed,open_time,close_time").eq("cafe_id", cafe.id).order("day_of_week"),
  ]);
  if (facilityResult.error || cafeFacilityResult.error || hoursResult.error) {
    return { source: "supabase", cafe: null, facilities: [], error: "Informasi fasilitas atau jam operasional belum dapat dimuat. Coba lagi." };
  }

  const selectedFacilityIds = (cafeFacilityResult.data ?? []).map((row) => row.facility_id);
  const openHours = (hoursResult.data ?? []).find((row) => !row.is_closed);
  return {
    source: "supabase",
    cafe: {
      id: cafe.id,
      name: cafe.name ?? "",
      address: cafe.address ?? "",
      description: cafe.description ?? "",
      mapsUrl: cafe.maps_url ?? "",
      photoUrl: cafe.photo_url ?? "",
      openTime: openHours?.open_time.slice(0, 5) ?? "08:00",
      closeTime: openHours?.close_time.slice(0, 5) ?? "22:00",
      selectedFacilityIds,
    },
    facilities: sortFacilities((facilityResult.data ?? []).map((facility) => ({ id: facility.id, name: displayFacilityName(facility.name) }))),
    error: null,
  };
}
