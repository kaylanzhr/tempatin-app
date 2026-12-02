"use client";

import { useActionState, useEffect, useState } from "react";
import { saveCapacityAllocation, saveWalkInCount, type CapacityFormState } from "@/app/mitra/kapasitas/actions";
import styles from "./capacity.module.css";

function Feedback({ state }: { state: CapacityFormState }) {
  if (!state.feedback) return null;
  return <p className={state.feedback.type === "success" ? styles.success : styles.error} role={state.feedback.type === "error" ? "alert" : "status"}>{state.feedback.text}</p>;
}

export function CapacityAllocationForm({ reservationQuota: initialReservation, walkInQuota: initialWalkIn, total, updatedAt }: { reservationQuota: number; walkInQuota: number; total: number; updatedAt: string | null }) {
  const [state, action, pending] = useActionState(saveCapacityAllocation, {});
  const [reservationQuota, setReservationQuota] = useState(String(initialReservation));
  const [walkInQuota, setWalkInQuota] = useState(String(initialWalkIn));
  useEffect(() => { setReservationQuota(String(initialReservation)); setWalkInQuota(String(initialWalkIn)); }, [updatedAt, initialReservation, initialWalkIn]);
  const numericReservation = Number(reservationQuota);
  const numericWalkIn = Number(walkInQuota);
  const valid = /^\d+$/.test(reservationQuota) && /^\d+$/.test(walkInQuota) && numericReservation + numericWalkIn === total;

  return <form action={action} className={styles.form}>
    <input type="hidden" name="expectedUpdatedAt" value={updatedAt ?? ""} />
    <div className={styles.allocationFields}>
      <label className={styles.field}>Kuota reservasi
        <span className={styles.inputWrap}><input aria-label="Kuota reservasi" name="reservationQuota" type="number" min="0" step="1" inputMode="numeric" required value={reservationQuota} onChange={(event) => setReservationQuota(event.target.value)} /><span>kursi</span></span>
      </label>
      <label className={styles.field}>Area walk-in
        <span className={styles.inputWrap}><input aria-label="Area walk-in" name="walkInQuota" type="number" min="0" step="1" inputMode="numeric" required value={walkInQuota} onChange={(event) => setWalkInQuota(event.target.value)} /><span>kursi</span></span>
      </label>
    </div>
    <p className={valid ? styles.rule : styles.ruleError} aria-live="polite">{valid ? `Total alokasi: ${numericReservation + numericWalkIn} dari ${total} kursi` : `Total alokasi harus tepat ${total} kursi.`}</p>
    {state.feedback && <Feedback state={state} />}
    <button className={styles.primaryButton} type="submit" disabled={pending || !valid}>{pending ? "Menyimpan…" : "Simpan alokasi"}</button>
  </form>;
}

export function WalkInCountForm({ occupied: initialOccupied, quota, updatedAt }: { occupied: number; quota: number; updatedAt: string | null }) {
  const [state, action, pending] = useActionState(saveWalkInCount, {});
  const [occupied, setOccupied] = useState(String(initialOccupied));
  useEffect(() => { setOccupied(String(initialOccupied)); }, [updatedAt, initialOccupied]);
  const current = Number(occupied);
  const valid = /^\d+$/.test(occupied) && current <= quota;
  return <form action={action} className={styles.walkForm}>
    <input type="hidden" name="expectedUpdatedAt" value={updatedAt ?? ""} />
    <div className={styles.counter}>
      <button type="button" aria-label="Kurangi pengunjung walk-in" disabled={pending || !valid || current <= 0} onClick={() => setOccupied(String(Math.max(0, current - 1)))}>−</button>
      <label className={styles.srOnly} htmlFor="walk-in-occupied">Jumlah pengunjung walk-in</label>
      <input id="walk-in-occupied" name="walkInOccupied" type="number" min="0" max={quota} step="1" inputMode="numeric" value={occupied} onChange={(event) => setOccupied(event.target.value)} aria-invalid={!valid} />
      <button type="button" aria-label="Tambah pengunjung walk-in" disabled={pending || !valid || current >= quota} onClick={() => setOccupied(String(Math.min(quota, current + 1)))}>+</button>
    </div>
    <p className={styles.rule}>Maksimal {quota} orang sesuai alokasi area walk-in.</p>
    {state.feedback && <Feedback state={state} />}
    <button className={styles.primaryButton} type="submit" disabled={pending || !valid}>{pending ? "Menyimpan…" : "Simpan jumlah walk-in"}</button>
  </form>;
}
