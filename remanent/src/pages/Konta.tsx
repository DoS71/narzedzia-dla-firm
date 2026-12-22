import { useState } from "react";
import { api } from "../api";
import type { Rola, Uzytkownik } from "../types";
import { Sekcja } from "../ui";
import type { Ctx } from "../ui";

const ROLE: { id: Rola; nazwa: string; opis: string }[] = [
  { id: "zakupy", nazwa: "Zakupy", opis: "start: Do zamówienia, W drodze, Przyjęte, Stany" },
  { id: "hala1", nazwa: "Hala 1", opis: "start: Przyjęcie dostaw" },
  { id: "produkcja", nazwa: "Produkcja", opis: "start: Plan produkcji, Zrobione, Tektura (w budowie)" },
  { id: "hala2", nazwa: "Hala 2", opis: "start: Przyjęcie z produkcji, Palety, Stany Hali 2 (w budowie)" },
  { id: "pracownik", nazwa: "Inna osoba", opis: "bez dostępów — nadasz je w zakładce Dostępy" },
  { id: "admin", nazwa: "Admin", opis: "wszystko" },
];
type Form = { id: string; login: string; imie: string; rola: Rola; haslo: string };
const pusty: Form = { id: "", login: "", imie: "", rola: "zakupy", haslo: "" };

/** Admin: konta osób i ich role. */
export default function Konta({ dane, odswiez, info, blad }: Ctx) {
  const [form, setForm] = useState<Form | null>(null);

  async function zapisz() {
    if (!form) return;
    try {
      await api("uzytkownik", form);
      info(form.id ? "Konto zmienione." : `Konto ${form.login} założone. Przekaż login i hasło tej osobie.`);
      setForm(null);
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }
  async function usun(u: Uzytkownik) {
    if (!window.confirm(`Usunąć konto ${u.login}? Osoba zostanie od razu wylogowana.`)) return;
    try {
      await api("uzytkownik", { id: u.id, usun: true });
      info("Konto usunięte.");
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }

  return (
    <Sekcja tytul="Konta" opis="Każda osoba ma własny login. Rola daje startowy zestaw zakładek — dokładnie ustawiasz je w zakładce „Dostępy”."
      akcje={<button className="btn small" onClick={() => setForm(pusty)}>+ Nowe konto</button>}>
      {form && (
        <div className="edit-box">
          <label>Login<input value={form.login} autoCapitalize="none" onChange={(e) => setForm({ ...form, login: e.target.value })} placeholder="np. zakupy" /></label>
          <label>Imię<input value={form.imie} onChange={(e) => setForm({ ...form, imie: e.target.value })} /></label>
          <label>Rola<select value={form.rola} onChange={(e) => setForm({ ...form, rola: e.target.value as Rola })}>
            {ROLE.map((r) => <option key={r.id} value={r.id}>{r.nazwa} — {r.opis}</option>)}</select></label>
          <label>{form.id ? "Nowe hasło (puste = bez zmian)" : "Hasło (min. 8 znaków)"}<input type="text" value={form.haslo} onChange={(e) => setForm({ ...form, haslo: e.target.value })} autoComplete="off" /></label>
          <div className="order-foot"><button className="btn ghost" onClick={() => setForm(null)}>Anuluj</button><button className="btn primary" onClick={zapisz}>Zapisz</button></div>
        </div>
      )}
      <div className="rows compact">
        <div className="row head user-row"><span>Osoba</span><span>Login</span><span>Rola</span><span /></div>
        {(dane.uzytkownicy ?? []).map((u) => (
          <div className="row user-row" key={u.id}>
            <span><b>{u.imie}</b>{u.id === dane.user.id && <small className="muted"> (Ty)</small>}</span>
            <span data-l="Login">{u.login}</span>
            <span data-l="Rola">{ROLE.find((r) => r.id === u.rola)?.nazwa}</span>
            <span className="btns">
              <button className="btn small ghost" onClick={() => setForm({ id: u.id, login: u.login, imie: u.imie, rola: u.rola, haslo: "" })}>Zmień</button>
              {u.id !== dane.user.id && <button className="btn small ghost danger" onClick={() => usun(u)}>Usuń</button>}
            </span>
          </div>
        ))}
      </div>
    </Sekcja>
  );
}
