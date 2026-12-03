import Link from "next/link";
import type { ReactNode } from "react";
import { MitraShell } from "@/components/mitra/mitra-shell";
import shared from "@/components/mitra/mitra-dashboard.module.css";
import styles from "./reservations.module.css";
import { formatReservationDate, formatReservationTime, reservationDetailHref, reservationListHref, reservationStatuses,
  reservationsPath, type PartnerReservation, type ReservationFilters, type ReservationStatus, type selectReservations } from "@/lib/mitra/reservation-filters";

export function ReservationWorkspace({ cafeName, fullName, isDemo, children }: { cafeName: string; fullName: string; isDemo: boolean; children: ReactNode }) {
  return <MitraShell cafeName={cafeName} fullName={fullName} isDemo={isDemo} currentPage="Reservasi">
    <main className={shared.main} id="konten-utama"><div className={shared.content}>
      {isDemo && <p className={styles.demoNotice}><span className={shared.simulationBadge}>Data simulasi</span>Reservasi contoh untuk pengujian, bukan pesanan aktual.</p>}
      {children}
      <footer className={shared.footer}><span>© 2026 Tempat.In · Ruang Mitra</span><span>Find. Book. Chill.</span></footer>
    </div></main>
  </MitraShell>;
}

export function ReservationState({ kind, backHref = reservationsPath }: { kind: "error" | "no-cafe" | "not-found"; backHref?: string }) {
  const title = kind === "error" ? "Reservasi belum dapat dimuat" : kind === "no-cafe" ? "Belum ada kafe yang terhubung" : "Reservasi tidak ditemukan";
  const text = kind === "error" ? "Terjadi kendala saat membaca data. Coba muat ulang halaman atau hubungi pengelola jika masalah berlanjut." : kind === "no-cafe" ? "Hubungi admin Tempat.In untuk menghubungkan akun mitra dengan kafe Anda." : "Reservasi ini tidak tersedia atau bukan milik kafe Anda.";
  return <section className={shared.state} role={kind === "error" ? "alert" : "status"}><h1>{title}</h1><p>{text}</p>
    <Link className={`${shared.button} ${shared.stateAction}`} href={kind === "no-cafe" ? "/mitra/profil" : backHref}>{kind === "error" ? "Coba lagi" : kind === "no-cafe" ? "Lihat pengaturan kafe" : "Kembali ke reservasi"}</Link>
  </section>;
}

export function ReservationStatusBadge({ status }: { status: string }) {
  const label = reservationStatuses[status as ReservationStatus] ?? "Status belum dikenal";
  const tone = status === "pending_payment" ? styles.pending : status === "cancelled" || status === "no_show" ? styles.cancelled : status === "confirmed" || status === "checked_in" ? styles.active : styles.neutral;
  return <span className={`${shared.status} ${tone}`}>{label}</span>;
}

export function ReservationListView({ filters, data }: { filters: ReservationFilters; data: ReturnType<typeof selectReservations> }) {
  const applied = { ...filters, page: data.page };
  return <>
    <section className={shared.intro}><div><h1>Reservasi</h1><p>Cari pesanan, cek jadwal, dan sambut pengunjungmu.</p></div></section>
    <form key={reservationListHref(applied)} action={reservationsPath} method="get" className={`${shared.card} ${styles.filters}`} aria-label="Filter reservasi">
      <label><span className="sr-only">Cari nama pemesan atau kode reservasi</span><input name="q" type="search" maxLength={100} placeholder="Cari nama pemesan atau kode reservasi" defaultValue={filters.q} /></label>
      <label><span className="sr-only">Tanggal kunjungan</span><input name="date" type="date" required defaultValue={filters.date} /></label>
      <label><span className="sr-only">Status reservasi</span><select name="status" defaultValue={filters.status}><option value="">Semua status</option>{Object.entries(reservationStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <button type="submit">Terapkan</button>
    </form>
    <section className={styles.metrics} aria-label="Ringkasan tanggal terpilih">
      <article className={shared.metric}><span>Semua reservasi</span><strong>{data.summary.total}</strong><p>Untuk tanggal terpilih</p></article>
      <article className={shared.metric}><span>Menunggu kedatangan</span><strong>{data.summary.confirmed}</strong><p>Reservasi terkonfirmasi</p></article>
      <article className={shared.metric}><span>Sedang di kafe</span><strong>{data.summary.checkedIn}</strong><p>Total {data.summary.occupiedSeats} kursi terpakai</p></article>
    </section>
    <section className={`${shared.card} ${styles.list}`} aria-labelledby="reservations-title">
      <div className={shared.sectionHeading}><h2 id="reservations-title">Daftar reservasi</h2><p className={styles.count}>{data.rows.length} dari {data.total} reservasi</p></div>
      {data.rows.length ? <div className={shared.tableWrap}><table className={shared.table}><thead><tr><th scope="col">Pemesan / kode</th><th scope="col">Jadwal</th><th scope="col">Orang</th><th scope="col">Status</th><th scope="col">Tindakan</th></tr></thead>
        <tbody>{data.rows.map((row) => <tr key={row.id}>
          <td data-label="Pemesan / kode"><strong>{row.customerName}</strong><small>{row.code}</small></td>
          <td data-label="Jadwal"><span>{formatReservationTime(row.startAt)}–{formatReservationTime(row.endAt)} WIB<small>{formatReservationDate(row.startAt)}{formatReservationDate(row.endAt) !== formatReservationDate(row.startAt) ? ` – ${formatReservationDate(row.endAt)}` : ""}</small></span></td>
          <td data-label="Orang">{row.partySize}</td><td data-label="Status"><ReservationStatusBadge status={row.status} /></td>
          <td data-label="Tindakan"><Link className={shared.detailLink} href={reservationDetailHref(row.id, applied)} aria-label={`Lihat detail ${row.code}`}>Lihat detail <span aria-hidden="true">→</span></Link></td>
        </tr>)}</tbody></table></div> : <div className={shared.empty} role="status"><p>{data.summary.total ? "Tidak ada reservasi yang cocok." : "Belum ada reservasi."}</p><p>Coba tanggal atau filter lain.</p></div>}
      <div className={styles.pagination}><p aria-live="polite">Menampilkan {data.first}–{data.last} dari {data.total} reservasi</p><nav aria-label="Halaman reservasi">
        {data.page > 1 ? <Link className={shared.button} href={reservationListHref(applied, data.page - 1)}>Sebelumnya</Link> : <span className={shared.button} aria-disabled="true">Sebelumnya</span>}
        <span className="sr-only">Halaman {data.page} dari {data.pageCount}</span>
        {data.page < data.pageCount ? <Link className={shared.button} href={reservationListHref(applied, data.page + 1)}>Berikutnya</Link> : <span className={shared.button} aria-disabled="true">Berikutnya</span>}
      </nav></div>
    </section>
  </>;
}

export function ReservationDetailView({ reservation: row, backHref }: { reservation: PartnerReservation; backHref: string }) {
  return <>
    <section className={shared.intro}><div><h1>Detail reservasi</h1><p>Informasi pesanan untuk kafe Anda.</p></div></section>
    <section className={`${shared.card} ${styles.detail}`} aria-label="Informasi reservasi"><h2>{row.code}</h2>
      {row.isDemo && <span className={shared.simulationBadge}>Data simulasi</span>}
      <dl><div><dt>Pemesan</dt><dd>{row.customerName}</dd></div><div><dt>Kode reservasi</dt><dd>{row.code}</dd></div>
        <div><dt>Mulai kunjungan</dt><dd>{formatReservationDate(row.startAt)}, {formatReservationTime(row.startAt)} WIB</dd></div>
        <div><dt>Selesai kunjungan</dt><dd>{formatReservationDate(row.endAt)}, {formatReservationTime(row.endAt)} WIB</dd></div>
        <div><dt>Jumlah orang</dt><dd>{row.partySize} orang</dd></div><div><dt>Status reservasi</dt><dd><ReservationStatusBadge status={row.status} /></dd></div>
      </dl><Link className={shared.button} href={backHref}>← Kembali ke daftar reservasi</Link>
    </section>
  </>;
}
