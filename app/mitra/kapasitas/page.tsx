import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MitraShell } from "@/components/mitra/mitra-shell";
import { CapacityAllocationForm, WalkInCountForm } from "@/components/mitra/capacity-controls";
import styles from "@/components/mitra/capacity.module.css";
import { requireRole } from "@/lib/auth/guards";
import { getMitraDashboardData } from "@/lib/mitra/dashboard-data";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Kapasitas Kafe | Tempat.In", description: "Atur pembagian kursi reservasi dan walk-in kafe Anda." };

function updatedLabel(value: string | null) {
  if (!value) return "belum tersedia";
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  return `${Math.floor(hours / 24)} hari lalu`;
}

function CapacityLoading() {
  return <MitraShell cafeName="Memuat kafe" fullName="Akun mitra" isDemo={false} currentPage="Kapasitas Kafe"><main className={styles.page} aria-busy="true"><div className={styles.content}><p role="status">Memuat kapasitas kafe…</p><section className={styles.card} /></div></main></MitraShell>;
}

async function CapacityContent() {
  const demoPreview = !getSupabaseConfig() && process.env.NODE_ENV === "development";
  const profile = demoPreview ? { fullName: "Akun mitra" } : await requireRole("mitra", "/mitra/kapasitas");
  const data = await getMitraDashboardData();
  const cafeName = data.cafe?.name || "Kafe Anda";
  const { capacity } = data;
  const reservationUsed = data.checkedInSeats;
  const reservationAvailable = Math.max(0, capacity.reservationQuota - reservationUsed);
  const walkInAvailable = Math.max(0, capacity.walkInQuota - capacity.walkInOccupied);
  const occupied = reservationUsed + capacity.walkInOccupied;
  const physicallyAvailable = Math.max(0, capacity.total - occupied);
  const dateTime = capacity.updatedAt ? new Date(capacity.updatedAt) : null;
  const updatedFull = dateTime ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(dateTime) : "belum tersedia";

  return <MitraShell cafeName={cafeName} fullName={profile.fullName || "Akun mitra"} isDemo={data.source === "simulation"} currentPage="Kapasitas Kafe">
    <main className={styles.page} id="konten-utama"><div className={styles.content}>
      <section className={styles.heading} aria-labelledby="capacity-title"><div><h1 id="capacity-title">Kapasitas Kafe</h1><p>Atur kursi reservasi dan walk-in agar jumlah di Tempat.In sesuai kondisi kafe.</p>{data.source === "simulation" && <span className={styles.mobileDemo}>Data simulasi</span>}</div><Link href="/mitra" className={styles.secondaryButton}>Kembali ke Dashboard</Link></section>

      {data.error ? <section className={styles.state} role="alert"><h2>Kapasitas belum dapat dimuat</h2><p>{data.error}</p><Link href="/mitra/kapasitas" className={styles.secondaryButton}>Coba lagi</Link></section>
        : !data.cafe ? <section className={styles.state} role="status"><h2>Belum ada kafe yang terhubung</h2><p>Akun ini belum terhubung ke kafe. Hubungi admin Tempat.In agar profil mitra dapat disiapkan.</p></section>
          : <>
            <section className={styles.summary} aria-label="Ringkasan kapasitas">
              <article><span>Total kursi fisik</span><strong>{capacity.total}</strong><small>{capacity.reservationQuota} reservasi + {capacity.walkInQuota} walk-in</small></article>
              <article><span>Kursi terpakai sekarang</span><strong>{occupied}</strong><small>{reservationUsed} reservasi check-in + {capacity.walkInOccupied} walk-in</small></article>
              <article><span>Kursi kosong secara fisik</span><strong>{physicallyAvailable}</strong><small>Kapasitas fisik dikurangi semua pengunjung yang sedang hadir</small></article>
              <article><span>Sisa kuota reservasi</span><strong>{reservationAvailable}</strong><small>Dari {capacity.reservationQuota} kursi reservasi, sebelum penahanan jadwal lain</small></article>
            </section>

            <div className={styles.grid}>
              <section className={styles.card} aria-labelledby="allocation-title"><h2 id="allocation-title">Alokasi kursi</h2><p className={styles.description}>Jumlah kuota reservasi dan area walk-in harus sama dengan kapasitas total kafe.</p><div className={styles.totalNote}><span>Kapasitas total kafe</span><strong>{capacity.total} kursi</strong></div><CapacityAllocationForm reservationQuota={capacity.reservationQuota} walkInQuota={capacity.walkInQuota} total={capacity.total} updatedAt={capacity.updatedAt} /><p className={styles.helper}>Kuota reservasi tidak dapat dikurangi di bawah jumlah kursi pada reservasi yang sudah diterima.</p></section>

              <section className={styles.card} aria-labelledby="walk-title"><h2 id="walk-title">Pengunjung walk-in</h2><p className={styles.description}>Catat jumlah pengunjung langsung yang sedang berada di kafe.</p><div className={styles.occupiedDisplay}><strong>{capacity.walkInOccupied}</strong><span>dari {capacity.walkInQuota} kursi walk-in terpakai</span></div><WalkInCountForm occupied={capacity.walkInOccupied} quota={capacity.walkInQuota} updatedAt={capacity.updatedAt} /><div className={styles.available}><span>Sisa kursi area walk-in</span><strong>{walkInAvailable}</strong></div></section>
            </div>

            <section className={styles.note} aria-label="Informasi kapasitas"><span className={styles.noteIcon} aria-hidden="true">i</span><div><strong>Perhitungan kursi tetap konsisten</strong><p>Total kursi terpakai = reservasi yang sudah check-in + pengunjung walk-in. Reservasi yang check-in tidak dihitung dua kali pada area walk-in.</p></div></section>
            <p className={styles.updated}>Diperbarui {updatedLabel(capacity.updatedAt)}{dateTime && <> · {updatedFull} WIB</>}</p>
          </>}

      <footer className={styles.footer}><span>© 2026 Tempat.In · Ruang Mitra</span><span>Find. Book. Chill.</span></footer>
    </div></main>
  </MitraShell>;
}

export default function MitraCapacityPage() {
  return <Suspense fallback={<CapacityLoading />}><CapacityContent /></Suspense>;
}
