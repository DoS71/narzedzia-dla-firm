import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { FUNKCJE, api } from "../api";
import { kolorGrupy, zmienne } from "../kolory";
import type { Uzytkownik } from "../types";
import { Pusto, Sekcja } from "../ui";
import type { Ctx } from "../ui";

const ROLA: Record<string, string> = { zakupy: "Zakupy", hala1: "Hala 1", produkcja: "Produkcja", hala2: "Hala 2", pracownik: "Inna osoba" };

/** Admin: lista kont → po kliknięciu osoby wszystkie zakładki ze wszystkich paneli do zaznaczenia.
 *  Konta, Dostępy i Ustawienia zostają tylko dla admina. Lista rośnie razem z panelem (FUNKCJE w api.ts i index.php). */
export default function Dostepy({ dane, odswiez, info, blad }: Ctx) {
  const osoby = (dane.uzytkownicy ?? []).filter((u) => u.rola !== "admin");
  const [wybrana, setWybrana] = useState<string>("");
  const [zaznaczone, setZaznaczone] = useState<string[]>([]);
  const [czeka, setCzeka] = useState(false);
  const osoba = osoby.find((u) => u.id === wybrana);
  const grupy = [...new Set(FUNKCJE.map((f) => f.grupa))];
  const zmienione = !!osoba && [...zaznaczone].sort().join() !== [...osoba.dostepy].sort().join();

  const otworz = (u: Uzytkownik) => { setWybrana(u.id); setZaznaczone(u.dostepy); };
  const przelacz = (id: string) => setZaznaczone((z) => (z.includes(id) ? z.filter((x) => x !== id) : [...z, id]));
  const calaGrupa = (g: string) => {
    const ids = FUNKCJE.filter((f) => f.grupa === g).map((f) => f.id);
    const wszystkie = ids.every((id) => zaznaczone.includes(id));
    setZaznaczone((z) => (wszystkie ? z.filter((x) => !ids.includes(x)) : [...new Set([...z, ...ids])]));
  };

  async function zapisz() {
    if (!osoba) return;
    setCzeka(true);
    try {
      await api("dostepy", { id: osoba.id, dostepy: zaznaczone });
      const poprzednie = osoba.dostepy;
      info(`Dostępy: ${osoba.imie} — zapisane. Osoba zobaczy zmiany po odświeżeniu strony.`,
        () => api("dostepy", { id: osoba.id, dostepy: poprzednie }).then(() => setZaznaczone(poprzednie)));
      await odswiez();
    } catch (e) {
      blad(e);
    } finally {
      setCzeka(false);
    }
  }

  return (
    <Sekcja tytul="Dostępy" opis="Wybierz osobę i zaznacz, które zakładki widzi — z dowolnego panelu. Konta, Dostępy i Ustawienia ma tylko admin.">
      {osoby.length === 0 ? <Pusto>Nie ma jeszcze kont pracowników — dodasz je w zakładce „Konta”.</Pusto> : (
        <div className={osoba ? "acc open" : "acc"}>
          <div className="acc-list">
            {osoby.map((u) => (
              <button key={u.id} className={u.id === wybrana ? "acc-person active" : "acc-person"} onClick={() => otworz(u)}>
                <span><b>{u.imie}</b><small className="muted">{u.login} | {ROLA[u.rola] ?? u.rola} | {u.dostepy.length} zakł.</small></span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
          {osoba ? (
            <div className="acc-detail">
              <header className="acc-head">
                <button className="btn small ghost only-mobile-inline" onClick={() => setWybrana("")}>← Lista</button>
                <h3>{osoba.imie}</h3>
                <button className="btn primary small" disabled={!zmienione || czeka} onClick={zapisz}>Zapisz dostępy</button>
              </header>
              <div className="acc-groups">
                {grupy.map((g) => {
                  const funkcje = FUNKCJE.filter((f) => f.grupa === g);
                  const ile = funkcje.filter((f) => zaznaczone.includes(f.id)).length;
                  return (
                    <div className="acc-group" key={g} style={zmienne(kolorGrupy(g), "g")}>
                      <div className="acc-group-head">
                        <span className="acc-dot" /> <b>{g}</b> <small className="muted">{ile}/{funkcje.length}</small>
                        <button className="btn small ghost" onClick={() => calaGrupa(g)}>{ile === funkcje.length ? "Odznacz wszystkie" : "Zaznacz wszystkie"}</button>
                      </div>
                      {funkcje.map((f) => (
                        <label key={f.id} className="check access-item">
                          <input type="checkbox" checked={zaznaczone.includes(f.id)} onChange={() => przelacz(f.id)} />
                          <span><b>{f.nazwa}</b><small className="muted"> — {f.opis}</small></span>
                        </label>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : <div className="acc-detail acc-hint"><Pusto>Kliknij osobę z listy.</Pusto></div>}
        </div>
      )}
    </Sekcja>
  );
}
