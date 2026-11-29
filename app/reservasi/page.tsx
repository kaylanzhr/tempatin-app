import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { Navbar } from "@/components/navbar";
import { CafeImage } from "@/components/cafe-image";
import { getActiveCafeById } from "@/lib/cafe-search-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getAccountProfile, roleDestinations } from "@/lib/auth/roles";

function ReservationLoading() {
  return <main className="shell reservation-page" aria-busy="true"><p role="status">Memuat formulir reservasi…</p></main>;
}

export default function ReservationFormPage({ searchParams }: PageProps<"/reservasi">) {
  return <Suspense fallback={<ReservationLoading />}><ReservationContent searchParams={searchParams} /></Suspense>;
}

async function ReservationContent({ searchParams }: Pick<PageProps<"/reservasi">, "searchParams">) {
  const query = await searchParams;
  const cafeId = typeof query.cafe === "string" ? query.cafe : "";
  const returnPath = `/reservasi?${new URLSearchParams({ cafe: cafeId }).toString()}`;
  const supabase = await createServerSupabaseClient();
  const { data: auth } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  if (!auth.user) redirect(`/login?next=${encodeURIComponent(returnPath)}`);
  const profile = await getAccountProfile(supabase!, auth.user.id);
  if (!profile || !profile.isActive || profile.role !== "pengguna") redirect(roleDestinations[profile?.role ?? "pengguna"]);
  const result = await getActiveCafeById(cafeId);
  if (result.status !== "ok" || !result.data) return <><Navbar /><main className="shell reservation-error"><h1>Kafe belum dapat dipilih</h1><p>Informasi kafe tidak tersedia. Silakan kembali ke Jelajah Tempat.</p><Link href="/jelajah-tempat" className="button button-primary">Jelajahi kafe</Link></main></>;
  const cafe = result.data;
  const money = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
  return <><Navbar /><main className="shell reservation-page"><Link href={`/kafe/${cafe.id}`} className="cafe-back-link">← Kembali ke detail kafe</Link><h1>Atur kunjungan</h1><p className="reservation-intro">Pilih jadwal dan jumlah orang untuk {cafe.name}.</p>
    <div className="reservation-layout"><section className="reservation-card"><h2>Rencana kunjungan</h2><form className="visit-form"><label>Tanggal<input name="tanggal" type="date" required /></label><label>Jam mulai<input name="jam" type="time" required /></label><label>Durasi<select name="durasi" defaultValue="2"><option value="1">1 jam</option><option value="2">2 jam</option><option value="3">3 jam</option><option value="4">4 jam</option></select></label><label>Jumlah orang<input name="jumlah" type="number" min="1" defaultValue="2" required /></label><label>Preferensi area<select name="area" defaultValue=""><option value="">Pilih area (opsional)</option><option>Indoor</option><option>Outdoor</option><option>Bebas</option></select></label><label className="visit-note-field">Catatan untuk kafe<textarea name="catatan" rows={3} maxLength={300} /></label><p className="reservation-capacity-note">Ketersediaan untuk jadwal pilihan akan diperiksa sebelum reservasi.</p><button type="button" className="button button-primary" disabled>Lanjutkan · alur reservasi belum tersedia</button></form></section>
    <aside className="reservation-card reservation-cafe"><CafeImage src={cafe.photoUrl || "/images/cafe-interior.svg"} name={cafe.name} placeholder={!cafe.photoUrl} /><h2>{cafe.name}</h2><p>{cafe.address}</p><div className="place-pricing"><div className="place-price-row"><span>Deposit per orang</span><strong>{cafe.bookingSettings ? money(cafe.bookingSettings.depositPerPerson) : "Belum tersedia"}</strong></div><p className="place-deposit-note">{cafe.bookingSettings ? `Bisa dipakai beli menu di ${cafe.name}.` : "Informasi deposit belum tersedia."}</p><p className="place-fee-note">Biaya platform {cafe.bookingSettings ? money(cafe.bookingSettings.platformFeePerBooking) : "belum tersedia"} per booking.</p></div></aside></div>
  </main></>;
}
