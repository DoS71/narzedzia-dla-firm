import type { ReactNode } from "react";
import { STATUS, proc } from "./api";
import type { Dane, Status } from "./types";

/** Wspólny kontekst każdej zakładki. */
export interface Ctx {
  dane: Dane;
  odswiez: () => Promise<void>;
  /** Komunikat; z `cofnij` pokazuje przycisk „Cofnij” (akcja odwrotna, potem panel sam się odświeży). */
  info: (tekst: string, cofnij?: () => unknown) => void;
  blad: (e: unknown) => void;
}

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge ${STATUS[status].klasa}`}>{STATUS[status].nazwa}</span>;
}

export function ProcentBar({ procent, status }: { procent: number | null; status: Status }) {
  const szer = procent === null ? 0 : Math.max(2, Math.min(100, procent * 100));
  return (
    <span className="pbar" title={proc(procent)}>
      <span className={`pbar-fill ${STATUS[status].klasa}`} style={{ width: `${szer}%` }} />
      <span className="pbar-text">{proc(procent)}</span>
    </span>
  );
}

export function Sekcja({ tytul, opis, akcje, children }: { tytul: ReactNode; opis?: ReactNode; akcje?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h2>{tytul}</h2>
          {opis && <p className="muted">{opis}</p>}
        </div>
        {akcje && <div className="card-actions">{akcje}</div>}
      </header>
      {children}
    </section>
  );
}

export function Pusto({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

export function Chipy<T extends string>({ wartosci, wybrana, onChange, wszystkie = "Wszystkie" }: {
  wartosci: { id: T; nazwa: string; licznik?: number }[];
  wybrana: T | "";
  onChange: (v: T | "") => void;
  wszystkie?: string;
}) {
  return (
    <div className="chips">
      <button type="button" className={wybrana === "" ? "chip active" : "chip"} onClick={() => onChange("")}>{wszystkie}</button>
      {wartosci.map((w) => (
        <button type="button" key={w.id} className={wybrana === w.id ? "chip active" : "chip"} onClick={() => onChange(w.id)}>
          {w.nazwa}{w.licznik !== undefined && <b>{w.licznik}</b>}
        </button>
      ))}
    </div>
  );
}

/** Pole liczby całkowitej ≥ 0; puste = brak wartości. */
export function Ilosc({ value, onChange, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean }) {
  return (
    <input className="qty" inputMode="numeric" pattern="[0-9]*" value={value} placeholder={placeholder} autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ""))} />
  );
}

/** Kolor etykiety dostawcy na kartach (jak w Trello). */
const ETYKIETA: Record<string, string> = { "Dostawca A": "#a970ff", "Dostawca B": "#3fb8e8", "Dostawca C": "#ef5fa7" };
export function Etykieta({ d }: { d: string }) {
  return <span className="kb-label" style={{ background: ETYKIETA[d] ?? "#7a8299" }}>{d}</span>;
}
