import { useState } from "react";
import { STATUS_ZAMOWIENIA, api, dataKrotka, dniDo, dzienTerminu, n } from "../api";
import type { Zamowienie } from "../types";
import { Etykieta, Pusto, Sekcja } from "../ui";
import type { Ctx } from "../ui";
import OknoZamowienia from "./OknoZamowienia";

/** osoba od zakupów — W drodze: każde zamówione zamówienie. Bez terminu dostawy = czerwone (do zrobienia). */
export default function WDrodze(ctx: Ctx) {
  const { dane, odswiez, info, blad } = ctx;
  const [okno, setOkno] = useState("");
  const [terminy, setTerminy] = useState<Record<string, string>>({});
  const lista = dane.zamowienia.filter((z) => ["w_drodze", "czesciowo", "braki"].includes(z.status))
    .sort((a, b) => Number(!!a.termin && !a.alert) - Number(!!b.termin && !b.alert) || (a.termin || "").localeCompare(b.termin || "") || a.utworzono.localeCompare(b.utworzono));
  const doZrobienia = lista.filter((z) => !z.termin || z.alert).length;

  async function zapiszTermin(z: Zamowienie) {
    try {
      await api("zamowienie", { id: z.id, akcja: "termin", termin: terminy[z.id] ?? "" });
      const stary = z.termin ?? "";
      info(`Termin dostawy ${z.id} zapisany.`, () => api("zamowienie", { id: z.id, akcja: "termin", termin: stary }));
      setTerminy((t) => Object.fromEntries(Object.entries(t).filter(([id]) => id !== z.id)));
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }
  const opisTerminu = (t: string) => {
    const d = dniDo(t);
    return d < 0 ? <span className="warn">{dzienTerminu(t)} — spóźnione {-d} dni</span> : d === 0 ? <b>dziś</b> : d === 1 ? <b>jutro</b> : <span>{dzienTerminu(t)} (za {d} dni)</span>;
  };

  return (
    <Sekcja tytul="W drodze" opis={doZrobienia ? `Do zrobienia: ${doZrobienia} — czerwone nie mają terminu dostawy albo przyszło mniej.` : "Wszystkie zamówienia mają termin dostawy."}>
      {lista.length === 0 ? <Pusto>Nic nie jest w drodze.</Pusto> : (
        <div className="road">
          {lista.map((z) => {
            const brakTerminu = !z.termin;
            const wartosc = terminy[z.id] ?? z.termin ?? "";
            return (
              <div key={z.id} className={`road-card ${z.alert ? "alert" : brakTerminu ? "missing" : ""}`}>
                <div className="road-main" onClick={() => setOkno(z.id)}>
                  <div className="kb-top"><Etykieta d={z.dostawca} /><b>{z.id}</b><span className={`badge st-${z.status}`}>{STATUS_ZAMOWIENIA[z.status]}</span></div>
                  <small className="muted">{z.pozycje.map((p) => `${p.sku} × ${n(p.zamowiono)}${p.przyjeto ? ` (przyszło ${n(p.przyjeto)})` : ""}`).join(" | ")}</small>
                  <small className="muted">Zamówione {dataKrotka(z.wyslano || z.utworzono)} | {z.kto}</small>
                </div>
                <div className="road-side">
                  {z.alert ? (
                    <button className="btn small primary" onClick={() => setOkno(z.id)}>Przyszło mniej — zdecyduj</button>
                  ) : (
                    <>
                      <span className="road-when">{z.termin ? opisTerminu(z.termin) : <b className="warn">Brak terminu dostawy</b>}</span>
                      <span className="road-set">
                        <input type="date" value={wartosc} onChange={(e) => setTerminy((t) => ({ ...t, [z.id]: e.target.value }))} />
                        <button className="btn small" disabled={wartosc === (z.termin ?? "")} onClick={() => zapiszTermin(z)}>Zapisz</button>
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {okno && dane.zamowienia.find((z) => z.id === okno) && <OknoZamowienia z={dane.zamowienia.find((z) => z.id === okno)!} {...ctx} onClose={() => setOkno("")} />}
    </Sekcja>
  );
}
