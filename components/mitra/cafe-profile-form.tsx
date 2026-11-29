"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { saveCafeProfile, type CafeProfileState } from "@/app/mitra/profil/actions";
import type { CafeProfileOption, CafeProfileValues } from "@/lib/mitra/cafe-profile-data";
import styles from "./cafe-profile.module.css";

const initialState: CafeProfileState = {};

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p className={styles.fieldError} id={id} role="alert">{message}</p> : null;
}

export function CafeProfileForm({
  cafe,
  facilities,
}: {
  cafe: CafeProfileValues;
  facilities: CafeProfileOption[];
}) {
  const [state, action, pending] = useActionState(saveCafeProfile, initialState, "/mitra/profil");
  const [values, setValues] = useState(cafe);
  const [imageFailed, setImageFailed] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const errors = state.errors;

  function update(name: keyof CafeProfileValues, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  function toggleFacility(id: string) {
    setValues((current) => ({
      ...current,
      selectedFacilityIds: current.selectedFacilityIds.includes(id)
        ? current.selectedFacilityIds.filter((facilityId) => facilityId !== id)
        : [...current.selectedFacilityIds, id],
    }));
  }

  return <>
    <div className={styles.heading}>
      <div><h1>Profil Kafe</h1><p>Bikin informasi kafemu jelas dan mudah ditemukan.</p></div>
      <div className={styles.actions}>
        <Link href={`/kafe/${cafe.id}`} className={styles.secondaryButton}>Lihat Listing</Link>
        <button type="submit" form="cafe-profile-form" className={styles.primaryButton} disabled={pending} aria-busy={pending}>{pending ? "Menyimpan…" : "Simpan"}</button>
      </div>
    </div>

    <form id="cafe-profile-form" action={action} noValidate aria-busy={pending} className={styles.form}>
      <input type="hidden" name="cafeId" value={cafe.id} />
      <div className={styles.profileGrid}>
        <section className={styles.card} aria-labelledby="basic-info-title">
          <h2 id="basic-info-title">Informasi dasar</h2>
          <div className={styles.fields}>
            <div className={styles.field}>
              <label htmlFor="cafe-name">Nama kafe</label>
              <input id="cafe-name" name="name" value={values.name} onChange={(event) => update("name", event.target.value)} maxLength={120} required aria-invalid={Boolean(errors?.name)} aria-describedby={errors?.name ? "cafe-name-error" : undefined} />
              <FieldError id="cafe-name-error" message={errors?.name} />
            </div>
            <div className={styles.field}>
              <label htmlFor="cafe-address">Alamat</label>
              <input id="cafe-address" name="address" value={values.address} onChange={(event) => update("address", event.target.value)} maxLength={240} required aria-invalid={Boolean(errors?.address)} aria-describedby={errors?.address ? "cafe-address-error" : undefined} />
              <FieldError id="cafe-address-error" message={errors?.address} />
            </div>
            <div className={styles.field}>
              <label htmlFor="cafe-description">Deskripsi kafe</label>
              <textarea id="cafe-description" name="description" value={values.description} onChange={(event) => update("description", event.target.value)} maxLength={2000} rows={3} aria-invalid={Boolean(errors?.description)} aria-describedby={errors?.description ? "cafe-description-error" : undefined} />
              <FieldError id="cafe-description-error" message={errors?.description} />
            </div>
          </div>

          <fieldset className={styles.facilityFieldset}>
            <legend>Fasilitas</legend>
            <div className={styles.facilities}>
              {facilities.map((facility) => <label key={facility.id} className={styles.facilityOption}>
                <input type="checkbox" name="facilityIds" value={facility.id} checked={values.selectedFacilityIds.includes(facility.id)} onChange={() => toggleFacility(facility.id)} />
                <span>{facility.name}</span>
              </label>)}
              {!facilities.length && <p className={styles.muted}>Pilihan fasilitas belum tersedia.</p>}
            </div>
          </fieldset>

          <div className={`${styles.field} ${styles.mapsField}`}>
            <label htmlFor="cafe-maps-url">Tautan lokasi</label>
            <input id="cafe-maps-url" name="mapsUrl" type="url" inputMode="url" placeholder="https://maps.google.com/..." value={values.mapsUrl} onChange={(event) => update("mapsUrl", event.target.value)} aria-invalid={Boolean(errors?.mapsUrl)} aria-describedby={errors?.mapsUrl ? "cafe-maps-error" : undefined} />
            <FieldError id="cafe-maps-error" message={errors?.mapsUrl} />
          </div>

          <div className={styles.profileNotes}><p>Identitas akun mitra dikelola oleh admin.</p><p>Perubahan profil akan tampil pada listing kafe.</p></div>
        </section>

        <div className={styles.sideCards}>
          <section className={`${styles.card} ${styles.photoCard}`} aria-labelledby="photo-title">
            <h2 id="photo-title">Foto kafe</h2>
            <div className={styles.photoPreview}>
              <Image src={imageFailed || !values.photoUrl ? "/images/cafe-interior.svg" : values.photoUrl} alt={`Foto ${values.name || "kafe"}`} width={640} height={300} unoptimized onError={() => setImageFailed(true)} />
            </div>
            <button type="button" className={styles.photoButton} onClick={() => photoInput.current?.focus()}>Ganti Foto</button>
            <div className={styles.field}>
              <label htmlFor="cafe-photo-url">Tautan foto</label>
              <input ref={photoInput} id="cafe-photo-url" name="photoUrl" type="url" inputMode="url" placeholder="https://..." value={values.photoUrl} onChange={(event) => { setImageFailed(false); update("photoUrl", event.target.value); }} aria-invalid={Boolean(errors?.photoUrl)} aria-describedby={errors?.photoUrl ? "cafe-photo-error" : "photo-help"} />
              <FieldError id="cafe-photo-error" message={errors?.photoUrl} />
              {!errors?.photoUrl && <p className={styles.helper} id="photo-help">Gunakan foto yang boleh dipublikasikan. Unggah foto belum tersedia; masukkan URL foto.</p>}
            </div>
          </section>

          <section className={`${styles.card} ${styles.hoursCard}`} aria-labelledby="hours-title">
            <h2 id="hours-title">Jam operasional</h2>
            <p className={styles.everyDay}>Setiap hari</p>
            <div className={styles.timeFields}>
              <div className={styles.field}>
                <label htmlFor="open-time">Buka</label>
                <input id="open-time" name="openTime" type="time" value={values.openTime} onChange={(event) => update("openTime", event.target.value)} required aria-invalid={Boolean(errors?.openTime)} aria-describedby={errors?.openTime ? "open-time-error" : undefined} />
                <FieldError id="open-time-error" message={errors?.openTime} />
              </div>
              <div className={styles.field}>
                <label htmlFor="close-time">Tutup</label>
                <input id="close-time" name="closeTime" type="time" value={values.closeTime} onChange={(event) => update("closeTime", event.target.value)} required aria-invalid={Boolean(errors?.closeTime)} aria-describedby={errors?.closeTime ? "close-time-error" : undefined} />
                <FieldError id="close-time-error" message={errors?.closeTime} />
              </div>
            </div>
            <p className={styles.timezone}>Zona waktu: WIB</p>
            <aside className={styles.notice}><strong>Perubahan jadwal?</strong><span>Pastikan reservasi aktif tetap tertangani.</span></aside>
          </section>
        </div>
      </div>

      {state.feedback && <p className={state.feedback.type === "success" ? styles.success : styles.error} role={state.feedback.type === "success" ? "status" : "alert"}>{state.feedback.text}</p>}
    </form>
  </>;
}
