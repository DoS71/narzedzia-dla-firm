import { useMemo, useState } from "react";
import type { DragEvent, ReactNode } from "react";
import { dostawcyZakupu, STATUS_ZAMOWIENIA, api, dataKrotka, dostawcy, dzienTerminu, n, proc } from "../api";
import type { Produkt, Zamowienie } from "../types";
import { Chipy, Ilosc, Etykieta } from "../ui";
import type { Ctx } from "../ui";
import OknoZamowienia from "./OknoZamowienia";

/** osoba od zakupów — Zamówienia: Zamówić już → W trakcie zamówienia → Pomyśleć o zamówieniu → Zamówione.
 *  Zaznaczasz karty (klik), poprawiasz ilość na karcie i klikasz „Zamów” → powstaje zamówienie (osobne u każdego dostawcy)
 *  z gotowym mailem. Po wysłaniu maila idzie do „Zamówione” i do zakładki „W drodze”. */
export default function Tablica(ctx: Ctx) {
  const { dane, odswiez, info, blad } = ctx;
  const [dostawca, setDostawca] = useState("");
  const [dobierz, setDobierz] = useState(false);
  const [wybor, setWybor] = useState<Record<string, string>>({});
  const [okno, setOkno] = useState<string>("");
  const [czeka, setCzeka] = useState(false);
  const [nad, setNad] = useState(false);

  // Na tablicy tylko produkty kupowane u dostawców (Dostawca A, B, C) — nie własna produkcja.
  const zakupowi = dostawcyZakupu(dane);
  const pasuje = (d: string) => zakupowi.includes(d) && (!dostawca || d === dostawca);
  const wTrakcieSku = new Set(dane.zamowienia.filter((z) => z.status === "w_trakcie").flatMap((z) => z.pozycje.map((p) => p.sku)));
  const kolumny = useMemo(() => {
    const prod = (st: Produkt["status"][]) => dane.produkty.filter((p) => st.includes(p.status) && pasuje(p.dostawca) && !wTrakcieSku.has(p.sku))
      .sort((a, b) => (a.procent ?? 9) - (b.procent ?? 9));
    const zam = (st: Zamowienie["status"][]) => dane.zamowienia.filter((z) => st.includes(z.status) && pasuje(z.dostawca));
    return {
      zamowic: prod(["zamowic"]),
      wTrakcie: zam(["w_trakcie"]).sort((a, b) => a.utworzono.localeCompare(b.utworzono)),
      pomyslec: prod(dobierz ? ["pomyslec", "dobrac"] : ["pomyslec"]),
      zamowione: zam(["w_drodze", "czesciowo", "braki"]).sort((a, b) => (a.termin || "9").localeCompare(b.termin || "9")),
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dane, dostawca, dobierz]);

  const przelacz = (p: Produkt) => setWybor((w) => (p.sku in w ? Object.fromEntries(Object.entries(w).filter(([s]) => s !== p.sku)) : { ...w, [p.sku]: String(p.doStu || "") }));
  const wybrane = dane.produkty.filter((p) => p.sku in wybor);
  const ileDostawcow = new Set(wybrane.map((p) => p.dostawca)).size;
  const niebieskich = dane.produkty.filter((p) => p.status === "dobrac" && pasuje(p.dostawca) && !wTrakcieSku.has(p.sku)).length;

  async function zamow() {
    const brak = wybrane.find((p) => !(Number(wybor[p.sku]) > 0));
    if (brak) return blad(new Error(`Wpisz ilość przy ${brak.sku}.`));
    setCzeka(true);
    try {
      const utworzone: string[] = [];
      for (const d of dostawcy(wybrane)) {
        const r = await api<{ zamowienie: Zamowienie }>("zamow", { dostawca: d, pozycje: wybrane.filter((p) => p.dostawca === d).map((p) => ({ sku: p.sku, ilosc: Number(wybor[p.sku]) })) });
        utworzone.push(r.zamowienie.id);
      }
      const pierwsze = utworzone[0];
      info(ileDostawcow > 1 ? `Utworzono ${ileDostawcow} zamówienia (osobno u każdego dostawcy) — są w „W trakcie zamówienia”.` : "Zamówienie utworzone — wyślij mail do dostawcy.",
        async () => { setOkno(""); for (const id of utworzone) await api("zamowienie", { id, akcja: "cofnij" }); });
      setWybor({});
      await odswiez();
      setOkno(pierwsze);
    } catch (e) {
      blad(e);
    } finally {
      setCzeka(false);
    }
  }
  const upusc = (e: DragEvent) => {
    e.preventDefault();
    setNad(false);
    const p = dane.produkty.find((x) => x.sku === e.dataTransfer.getData("text/sku"));
    if (p && !(p.sku in wybor)) przelacz(p);
  };

  const kartaProduktu = (p: Produkt) => {
    const wybrany = p.sku in wybor;
    return (
      <div key={p.sku} className={`kb-card ${wybrany ? "picked" : ""} ${p.status === "dobrac" ? "blue" : ""}`} draggable
        onDragStart={(e) => e.dataTransfer.setData("text/sku", p.sku)} onClick={() => przelacz(p)}>
        <div className="kb-top"><Etykieta d={p.dostawca} />{p.status === "dobrac" && <span className="badge s-blue">do dobrania</span>}<span className="kb-sel">{wybrany ? "✓" : ""}</span></div>
        <b>{p.sku}</b>
        <small className="muted">{p.opis}</small>
        <div className="kb-meta"><span>Stan <b>{n(p.stan)}</b></span><span>{proc(p.procent)}</span><span>{n(p.tydz)}/tydz.</span>{p.wDrodze > 0 && <span>w drodze {n(p.wDrodze)}</span>}</div>
        {wybrany ? (
          <div className="kb-qty" onClick={(e) => e.stopPropagation()}>
            <span>Zamawiam</span><Ilosc value={wybor[p.sku]} onChange={(v) => setWybor((w) => ({ ...w, [p.sku]: v }))} />
            {p.paczka > 1 && <small className="muted">po {p.paczka}</small>}
          </div>
        ) : <div className="kb-meta"><span>Do 100%: <b>{n(p.doStu)}</b></span></div>}
      </div>
    );
  };
  const kartaZamowienia = (z: Zamowienie) => {
    const bezTerminu = z.status !== "w_trakcie" && !z.termin;
    return (
      <div key={z.id} className={`kb-card ${z.alert ? "alert" : bezTerminu ? "warn-card" : ""}`} onClick={() => setOkno(z.id)}>
        <div className="kb-top"><Etykieta d={z.dostawca} /><span className={`badge st-${z.status}`}>{STATUS_ZAMOWIENIA[z.status]}</span></div>
        <b>{z.id}</b>
        <small className="muted">{z.pozycje.map((p) => `${p.sku} × ${n(p.zamowiono)}`).join(", ")}</small>
        <div className="kb-meta">
          <span>{dataKrotka(z.utworzono)}</span>
          {z.status === "w_trakcie" ? <span className="kb-todo">wyślij mail</span> : z.termin ? <span>dostawa {dzienTerminu(z.termin)}</span> : <span className="warn">brak terminu</span>}
        </div>
      </div>
    );
  };
  const kolumna = (id: string, tytul: string, klasa: string, karty: ReactNode[], extra?: Partial<React.HTMLAttributes<HTMLElement>>) => (
    <section className={`kb-col ${klasa}`} key={id} {...extra}>
      <header><span>{tytul}</span><b>{karty.length}</b></header>
      <div className="kb-cards">{karty.length ? karty : <p className="kb-empty">pusto</p>}</div>
    </section>
  );
  const otwarte = dane.zamowienia.find((z) => z.id === okno);

  return (
    <div className="stack">
      <div className="kb-toolbar">
        <Chipy wartosci={dostawcy(dane.produkty).filter((d) => zakupowi.includes(d)).map((d) => ({ id: d, nazwa: d }))} wybrana={dostawca} onChange={setDostawca} wszystkie="Wszyscy dostawcy" />
        <button className={dobierz ? "btn small active" : "btn small"} onClick={() => setDobierz(!dobierz)}><span className="dot s-blue" /> {dobierz ? "Ukryj do dobrania" : `Pokaż do dobrania (${niebieskich})`}</button>
        <span className="kb-spacer" />
        {wybrane.length > 0 && <button className="btn ghost small" onClick={() => setWybor({})}>Odznacz</button>}
        <button className="btn primary" disabled={!wybrane.length || czeka} onClick={zamow}>
          Zamów{wybrane.length ? ` (${wybrane.length} poz.${ileDostawcow > 1 ? `, ${ileDostawcow} dostawców` : ""})` : ""}
        </button>
      </div>
      <div className="kb kb-wide">
        {kolumna("zamowic", "Zamówić już", "c-red", kolumny.zamowic.map(kartaProduktu))}
        {kolumna("wtrakcie", "W trakcie zamówienia", nad ? "c-progress over" : "c-progress", kolumny.wTrakcie.map(kartaZamowienia), {
          onDragOver: (e) => { e.preventDefault(); setNad(true); }, onDragLeave: () => setNad(false), onDrop: upusc,
        })}
        {kolumna("pomyslec", dobierz ? "Pomyśleć / do dobrania" : "Pomyśleć o zamówieniu", "c-orange", kolumny.pomyslec.map(kartaProduktu))}
        {kolumna("zamowione", "Zamówione", "c-green", kolumny.zamowione.map(kartaZamowienia))}
      </div>
      {otwarte && <OknoZamowienia z={otwarte} {...ctx} onClose={() => setOkno("")} />}
    </div>
  );
}
