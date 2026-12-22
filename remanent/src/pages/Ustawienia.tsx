import { useState } from "react";
import { api, dataKrotka } from "../api";
import type { Dostawca } from "../types";
import { Sekcja } from "../ui";
import type { Ctx } from "../ui";

/** Admin: dostawcy (mail, czas dostawy), progi, 100%, data startu, Sellasist i klucz dla n8n. */
export default function Ustawienia({ dane, odswiez, info, blad }: Ctx) {
  const u = dane.ustawienia;
  const [f, setF] = useState({
    progCzerwony: String(Math.round(u.progCzerwony * 100)), progPomaranczowy: String(Math.round(u.progPomaranczowy * 100)),
    progNiebieski: String(Math.round(u.progNiebieski * 100)), tygodnie: String(u.tygodnie), dataStartu: u.dataStartu.slice(0, 10),
  });
  const [dost, setDost] = useState<Dostawca[]>(u.dostawcy);
  const [statusy, setStatusy] = useState(u.statusyPomijane);
  const [wyslane, setWyslane] = useState(u.statusyWyslane);
  const [zwrot, setZwrot] = useState(u.statusyZwrot);
  const [token, setToken] = useState("");
  const pole = (k: keyof typeof f, nazwa: string, dopisek = "") => (
    <label>{nazwa}<span className="with-suffix"><input inputMode="numeric" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/[^\d.]/g, "") })} />{dopisek}</span></label>
  );
  const zmienDost = (i: number, zmiana: Partial<Dostawca>) => setDost((d) => d.map((x, j) => (j === i ? { ...x, ...zmiana } : x)));

  async function zapisz(co: Record<string, unknown>, poprzednie: Record<string, unknown>, tekst: string) {
    try {
      await api("ustawienia", co);
      info(tekst, () => api("ustawienia", poprzednie));
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }
  async function nowyToken() {
    if (u.tokenUstawiony && !window.confirm("Nowy klucz unieważni stary — trzeba go będzie wkleić w n8n. Dalej?")) return;
    try {
      setToken((await api<{ token: string }>("token", {})).token);
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }

  return (
    <div className="stack">
      <Sekcja tytul="Dostawcy" opis="U nich zamawia osoba od zakupów. Mail trafia do okna zamówienia („Otwórz w poczcie”), a czas dostawy doliczamy do 100% (żeby zamówić na czas).">
        <div className="rows compact">
          <div className="row head sup-row"><span>Dostawca</span><span>Mail do zamówień</span><span>Dostawa (dni)</span><span /></div>
          {dost.map((d, i) => (
            <div className="row sup-row" key={i}>
              <span><input value={d.nazwa} onChange={(e) => zmienDost(i, { nazwa: e.target.value })} /></span>
              <span><input type="email" value={d.email} placeholder="zamowienia@…" onChange={(e) => zmienDost(i, { email: e.target.value })} /></span>
              <span><input className="qty" inputMode="numeric" value={String(d.dni)} onChange={(e) => zmienDost(i, { dni: Number(e.target.value.replace(/\D/g, "") || 0) })} /></span>
              <span><button className="btn small ghost danger" onClick={() => setDost((x) => x.filter((_, j) => j !== i))}>Usuń</button></span>
            </div>
          ))}
        </div>
        <div className="order-foot">
          <button className="btn small ghost" onClick={() => setDost((x) => [...x, { nazwa: "", email: "", dni: 4 }])}>+ Dostawca</button>
          <button className="btn primary" onClick={() => zapisz({ dostawcy: dost }, { dostawcy: u.dostawcy }, "Dostawcy zapisani.")}>Zapisz dostawców</button>
        </div>
      </Sekcja>

      <Sekcja tytul="Progi i 100%" opis="100% = średnia sprzedaż z tygodnia × (tygodnie + dni dostawy danego dostawcy / 7). Średnia z 8 ostatnich pełnych tygodni bez najlepszego (jednorazowy „bum” nie zawyża).">
        <div className="edit-box">
          {pole("progCzerwony", "Czerwony — zamówić już (do)", "%")}
          {pole("progPomaranczowy", "Pomarańczowy — pomyśleć (do)", "%")}
          {pole("progNiebieski", "Niebieski — do dobrania (do)", "%")}
          {pole("tygodnie", "Tygodnie sprzedaży = 100%", "tyg.")}
          <label>Data startu (remanent początkowy)<input type="date" value={f.dataStartu} onChange={(e) => setF({ ...f, dataStartu: e.target.value })} /></label>
          <div className="order-foot"><button className="btn primary" onClick={() => zapisz({
            progCzerwony: Number(f.progCzerwony) / 100, progPomaranczowy: Number(f.progPomaranczowy) / 100, progNiebieski: Number(f.progNiebieski) / 100,
            tygodnie: Number(f.tygodnie), dataStartu: f.dataStartu,
          }, { progCzerwony: u.progCzerwony, progPomaranczowy: u.progPomaranczowy, progNiebieski: u.progNiebieski, tygodnie: u.tygodnie, dataStartu: u.dataStartu.slice(0, 10) }, "Ustawienia zapisane.")}>Zapisz</button></div>
        </div>
      </Sekcja>

      <Sekcja tytul="Sprzedaż z Sellasist" opis="n8n co 15 minut pobiera zamówienia z Sellasist i wysyła je tu. Panel sam zamienia pozycje na sztuki produktów (paczki z cenników, ręczne przypisania z zakładki Produkty). Stan zmniejsza się dopiero, gdy zamówienie dostanie status „wysłane”.">
        <p>Ostatnio: <b>{u.saSync ? dataKrotka(u.saSync) : "jeszcze nie było"}</b>{u.saPobranoDo && <span className="muted"> | zamówienia pobrane do {dataKrotka(u.saPobranoDo)}</span>}</p>
        {u.saOpis && <p className="muted">{u.saOpis}</p>}
        <label>Statusy = wysłane — od nich zamówienie zmniejsza stan (fragmenty nazw, po przecinku)
          <span className="with-suffix"><input value={wyslane} onChange={(e) => setWyslane(e.target.value)} style={{ width: "100%" }} />
            <button className="btn small" disabled={wyslane === u.statusyWyslane} onClick={() => zapisz({ statusyWyslane: wyslane }, { statusyWyslane: u.statusyWyslane }, "Statusy wysyłki zapisane — sprzedaż przeliczona.")}>Zapisz</button></span>
        </label>
        <label>Statusy = zwrot — towar wrócił do nas, oddajemy na stan (zwrotu Amazon bez odesłania kartonów tu NIE wpisuj)
          <span className="with-suffix"><input value={zwrot} onChange={(e) => setZwrot(e.target.value)} style={{ width: "100%" }} />
            <button className="btn small" disabled={zwrot === u.statusyZwrot} onClick={() => zapisz({ statusyZwrot: zwrot }, { statusyZwrot: u.statusyZwrot }, "Statusy zwrotów zapisane — stany przeliczone.")}>Zapisz</button></span>
        </label>
        <label>Statusy Sellasist, których nie liczymy wcale (anulowane itp.)
          <span className="with-suffix"><input value={statusy} onChange={(e) => setStatusy(e.target.value)} style={{ width: "100%" }} />
            <button className="btn small" disabled={statusy === u.statusyPomijane} onClick={() => zapisz({ statusyPomijane: statusy }, { statusyPomijane: u.statusyPomijane }, "Statusy zapisane — sprzedaż przeliczona.")}>Zapisz</button></span>
        </label>
        {u.saStatusy.length > 0 && (
          <div className="rows compact" style={{ marginTop: 12 }}>
            <div className="row head po-row"><span>Status w Sellasist</span><span>Zamówień</span><span>Co robi panel</span><span /></div>
            {u.saStatusy.map((s) => (
              <div className="row po-row" key={s.nazwa}>
                <span><b>{s.nazwa}</b></span><span data-l="Zamówień">{s.ile}</span>
                <span data-l="Co robi panel" className={s.typ === "wyslane" ? "good" : s.typ === "pomijane" ? "muted" : ""}>
                  {s.typ === "wyslane" ? "✓ wysłane — odejmuje ze stanu" : s.typ === "zwrot" ? "↩ zwrot — oddaje na stan" : s.typ === "pomijane" ? "nie liczy wcale" : "jeszcze nie wysłane (dopisz wyżej, jeśli to wysyłka)"}</span><span />
              </div>
            ))}
          </div>
        )}
      </Sekcja>

      <Sekcja tytul="Klucz dla n8n" opis="Klucz wklejasz w n8n w poświadczeniu „Remanent — klucz” (Header Auth, nazwa nagłówka X-Panel-Token). Ten sam klucz działa dla obu przepływów.">
        <p>Klucz: {u.tokenUstawiony ? "ustawiony" : <b className="warn">nie ma — wygeneruj</b>}
          {u.ostatniSync && <span className="muted"> | arkusz (stary przepływ): {dataKrotka(u.ostatniSync)}</span>}</p>
        {token && <div className="note"><p>Skopiuj teraz — drugi raz się nie pokaże:</p><code className="token">{token}</code></div>}
        <button className="btn" onClick={nowyToken}>{u.tokenUstawiony ? "Wygeneruj nowy klucz" : "Wygeneruj klucz dla n8n"}</button>
      </Sekcja>
    </div>
  );
}
