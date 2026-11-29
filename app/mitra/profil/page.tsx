import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MitraShell } from "@/components/mitra/mitra-shell";
import { CafeProfileForm } from "@/components/mitra/cafe-profile-form";
import styles from "@/components/mitra/cafe-profile.module.css";
import { requireRole } from "@/lib/auth/guards";
import { getMitraCafeProfileData } from "@/lib/mitra/cafe-profile-data";

export const metadata: Metadata = {
  title: "Profil Kafe | Tempat.In",
  description: "Perbarui informasi publik dan jam operasional kafe Anda.",
};

async function ProfileContent() {
  const profile = await requireRole("mitra", "/mitra/profil");
  const data = await getMitraCafeProfileData();
  const cafeName = data.cafe?.name || "Kafe Anda";

  return <MitraShell cafeName={cafeName} fullName={profile.fullName || "Akun mitra"} isDemo={data.source === "simulation"} currentPage="Profil Kafe">
    <main className={styles.page} id="konten-utama"><div className={styles.content}>
      {data.error ? <><section className={styles.heading} aria-labelledby="profile-title"><div><h1 id="profile-title">Profil Kafe</h1><p>Bikin informasi kafemu jelas dan mudah ditemukan.</p></div></section><section className={styles.emptyState} role="alert"><h2>Profil kafe belum dapat dimuat</h2><p>{data.error}</p><Link href="/mitra/profil" className={styles.secondaryButton}>Coba lagi</Link></section></>
        : data.cafe ? <CafeProfileForm cafe={data.cafe} facilities={data.facilities} />
          : <><section className={styles.heading} aria-labelledby="profile-title"><div><h1 id="profile-title">Profil Kafe</h1><p>Bikin informasi kafemu jelas dan mudah ditemukan.</p></div></section><section className={styles.emptyState} role="status"><h2>Belum ada kafe yang terhubung</h2><p>Akun mitra ini belum memiliki kafe. Hubungi admin Tempat.In untuk menghubungkan kafe ke akunmu.</p></section></>}

      <footer className={styles.footer}><span>© 2026 Tempat.In · Ruang Mitra</span><span>Find. Book. Chill.</span></footer>
    </div></main>
  </MitraShell>;
}

function ProfileLoading() {
  return <MitraShell cafeName="Memuat kafe" fullName="Akun mitra" isDemo={false} currentPage="Profil Kafe"><main className={styles.page} aria-busy="true"><div className={styles.content}><p role="status">Memuat profil kafe…</p><section className={styles.emptyState} /></div></main></MitraShell>;
}

export default function MitraCafeProfilePage() {
  return <Suspense fallback={<ProfileLoading />}><ProfileContent /></Suspense>;
}
