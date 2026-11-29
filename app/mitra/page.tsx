import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MitraShell } from "@/components/mitra/mitra-shell";
import styles from "@/components/mitra/mitra-dashboard.module.css";
import { requireRole } from "@/lib/auth/guards";
import { getMitraDashboardData } from "@/lib/mitra/dashboard-data";

export const metadata: Metadata = { title: "Dashboard Mitra | Tempat.In", description: "Pantau reservasi dan kapasitas kafe Anda." };

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(date);
}
function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(new Date(value));
}
function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(new Date()));
  return hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";
}
function statusLabel(status: string) {
  const normalized = status.toLowerCase();
  if (normalized === "checked_in" || normalized === "sedang_di_kafe") return "Sedang di kafe";
  if (normalized === "completed" || normalized === "selesai") return "Selesai";
  if (normalized === "confirmed" || normalized === "dikonfirmasi") return "Dikonfirmasi";
  return status.replaceAll("_", " ");
}
function updatedLabel(value: string | null) {
  if (!value) return "belum tersedia";
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  return `${Math.floor(hours / 24)} hari lalu`;
}

async function DashboardContent() {
  const profile = await requireRole("mitra", "/mitra");
  const data = await getMitraDashboardData();
  const cafeName = data.cafe?.name ?? "Kafe Anda";
  const capacity = data.capacity;
  const reservationAvailability = Math.max(0, capacity.reservationQuota - data.checkedInSeats);
  const walkInAvailability = Math.max(0, capacity.walkInQuota - capacity.walkInOccupied);
  const maxTrend = Math.max(1, ...data.trend.map((point) => point.count));

  return <MitraShell cafeName={cafeName} fullName={profile.fullName ?? "Akun mitra"} isDemo={data.source === "simulation"}>
    <main className={styles.main} id="konten-utama"><div className={styles.content}>
      <section className={styles.intro} aria-labelledby="mitra-title"><div><h1 id="mitra-title">{greeting()}, {cafeName}!</h1><p>Pantau reservasi dan siapkan tempat nyaman buat pengunjungmu.</p></div><time className={styles.datePill} dateTime={new Date().toISOString()}>{formatDate(new Date())}</time></section>

      {data.error && <section className={styles.state} role="alert"><h2>Data belum dapat dimuat</h2><p>{data.error}</p><Link href="/mitra" className={`${styles.button} ${styles.stateAction}`}>Coba lagi</Link></section>}
      {!data.error && !data.cafe && <section className={styles.state} role="status"><h2>Belum ada kafe yang terhubung</h2><p>Akun ini belum terhubung ke kafe. Hubungi admin Tempat.In agar profil mitra dapat disiapkan.</p></section>}

      {data.cafe && <>
        <section className={styles.metricsGrid} aria-label="Ringkasan operasional hari ini">
          <article className={styles.metric}><span>Reservasi hari ini</span><strong>{data.reservationsToday}</strong><p>Reservasi yang terkonfirmasi</p></article>
          <article className={styles.metric}><span>Kuota reservasi tersedia</span><strong>{reservationAvailability}</strong><p>Dari kuota {capacity.reservationQuota} kursi reservasi</p></article>
          <article className={styles.metric}><span>Kursi dipakai pemesan</span><strong>{data.checkedInSeats}</strong><p>Pemesan yang sudah check-in</p></article>
          <article className={styles.metric}><span>Pengunjung walk-in</span><strong>{capacity.walkInOccupied}</strong><p>Dari {capacity.walkInQuota} kursi area walk-in · {walkInAvailability} tersedia</p></article>
        </section>

        <div className={styles.activityGrid}>
          <section className={styles.card} aria-labelledby="trend-title"><h2 id="trend-title">Reservasi 7 hari terakhir</h2><p className={styles.subheading}>Jumlah reservasi terkonfirmasi per hari</p><div className={styles.chart} role="img" aria-label={`Tren reservasi tujuh hari: ${data.trend.map((point) => `${point.label}, ${point.count}`).join("; ")}`}>
            {data.trend.map((point, index) => <div className={styles.chartColumn} key={point.date}><span className={styles.chartCount}>{point.count}</span><span className={`${styles.chartBar} ${index === data.trend.length - 1 ? styles.chartBarLatest : ""}`} style={{ height: `${Math.max(8, (point.count / maxTrend) * 96)}px` }} /><span className={styles.chartLabel}>{point.label}</span></div>)}
          </div></section>
          <aside className={`${styles.card} ${styles.panel}`}><h2>Biar operasional tetap rapi</h2><p>Ketersediaan diperbarui {updatedLabel(capacity.updatedAt)}.</p><p>Catat walk-in saat datang atau pulang.</p><Link href="/mitra/kapasitas" className={styles.button}>Perbarui Kapasitas</Link><p className={styles.panelNote}>Total {capacity.total} kursi = {capacity.reservationQuota} reservasi + {capacity.walkInQuota} walk-in. Area dipisahkan.</p></aside>
        </div>

        <section className={styles.card} aria-labelledby="reservations-title"><div className={styles.sectionHeading}><h2 id="reservations-title">Reservasi hari ini</h2><Link href="/mitra/reservasi">Lihat semua <span aria-hidden="true">→</span></Link></div>
          {!data.reservations.length ? <p className={styles.empty} role="status">Belum ada reservasi untuk hari ini.</p> : <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Pemesan / kode</th><th>Jadwal</th><th>Orang</th><th>Status</th><th>Tindakan</th></tr></thead><tbody>{data.reservations.map((reservation) => <tr key={reservation.id}><td data-label="Pemesan / kode"><strong>{reservation.name}</strong><small>{reservation.code}</small></td><td data-label="Jadwal">{formatTime(reservation.startAt)} WIB<small>{formatDate(new Date(reservation.startAt))}</small></td><td data-label="Orang">{reservation.partySize}</td><td data-label="Status"><span className={styles.status}>{statusLabel(reservation.status)}</span></td><td data-label="Tindakan"><Link className={styles.detailLink} href={`/mitra/reservasi/${reservation.id}`}>Lihat detail <span aria-hidden="true">→</span></Link></td></tr>)}</tbody></table></div>}
          <p className={styles.footnote}>Tinjau kode pesanan sebelum mencatat kedatangan.</p>
        </section>
      </>}
      <footer className={styles.footer}><span>© 2026 Tempat.In · Ruang Mitra</span><span>Find. Book. Chill.</span></footer>
    </div></main>
  </MitraShell>;
}

function DashboardLoading() {
  return <MitraShell cafeName="Memuat kafe" fullName="Akun mitra" isDemo={false}><main className={styles.main} aria-busy="true"><div className={styles.content}><p role="status">Memuat dashboard mitra…</p><div className={styles.metricsGrid}>{Array.from({ length: 4 }, (_, index) => <div className={styles.metric} key={index} />)}</div></div></main></MitraShell>;
}

export default function PartnerDashboardPage() {
  return <Suspense fallback={<DashboardLoading />}><DashboardContent /></Suspense>;
}
