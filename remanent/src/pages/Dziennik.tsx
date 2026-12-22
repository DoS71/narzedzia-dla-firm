import { useEffect, useState } from "react";
import { api, dataKrotka, n } from "../api";
import type { Ruch } from "../types";
import { Chipy, Pusto, Sekcja } from "../ui";
import type { Ctx } from "../ui";

const TYPY: { id: Ruch["typ"]; nazwa: string }[] = [
  { id: "sprzedaz", nazwa: "Sprzedaż" }, { id: "zwrot", nazwa: "Zwrot" }, { id: "dostawa", nazwa: "Dostawa" },
  { id: "strata", nazwa: "Strata" }, { id: "korekta", nazwa: "Korekta (remanent)" }, { id: "start", nazwa: "Remanent początkowy" },
];
const nazwaTypu = (t: Ruch["typ"]) => TYPY.find((x) => x.id === t)?.nazwa ?? t;

/** Admin: każdy ruch magazynu — kto, kiedy, ile i dlaczego. */
export default function Dziennik({ blad, info, odswiez }: Ctx) {
  const [typ, setTyp] = useState<Ruch["typ"] | "">("");
  const [sku, setSku] = useState("");
  const [szukaneSku, setSzukaneSku] = useState("");
  const [ruchy, setRuchy] = useState<Ruch[] | null>(null);
  const [wersja, setWersja] = useState(0);
  const daSieCofnac = (r: Ruch) => r.typ === "strata" || r.typ === "korekta" || (r.typ === "dostawa" && /^d\d/.test(r.k));
  async function cofnij(r: Ruch) {
    if (!window.confirm(`Cofnąć ten ruch? ${r.sku} ${r.il > 0 ? "+" : ""}${r.il} (${r.op})`)) return;
    try {
      await api("ruch_cofnij", { klucz: r.k });
      info("Ruch cofnięty — stan przeliczony.");
      setWersja((w) => w + 1);
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }

  useEffect(() => {
    let aktualne = true;
    api<{ ruchy: Ruch[] }>("ruchy", undefined, `&typ=${encodeURIComponent(typ)}&sku=${encodeURIComponent(szukaneSku)}`)
      .then((r) => { if (aktualne) setRuchy(r.ruchy); })
      .catch(blad);
    return () => { aktualne = false; };
  }, [typ, szukaneSku, blad, wersja]);

  return (
    <Sekcja tytul="Dziennik ruchów" opis="Ostatnie 1000 ruchów (najnowsze na górze). Stan każdego produktu to suma jego ruchów.">
      <div className="filters">
        <form onSubmit={(e) => { e.preventDefault(); setSzukaneSku(sku.trim()); }} className="inline-form">
          <input className="search" placeholder="Dokładny SKU, Enter" value={sku} onChange={(e) => setSku(e.target.value)} />
          {szukaneSku && <button type="button" className="btn small ghost" onClick={() => { setSku(""); setSzukaneSku(""); }}>Wyczyść</button>}
        </form>
        <Chipy wartosci={TYPY} wybrana={typ} onChange={setTyp} wszystkie="Wszystkie ruchy" />
      </div>
      {!ruchy ? <p className="muted">Ładowanie…</p> : ruchy.length === 0 ? <Pusto>Brak ruchów.</Pusto> : (
        <div className="rows compact">
          <div className="row head log-row"><span>Kiedy</span><span>Ruch</span><span>Produkt</span><span>Ilość</span><span>Opis</span><span>Kto</span><span /></div>
          {ruchy.map((r) => (
            <div className="row log-row" key={r.k}>
              <span data-l="Kiedy">{dataKrotka(r.t)}</span>
              <span data-l="Ruch"><span className={`badge t-${r.typ}`}>{nazwaTypu(r.typ)}</span></span>
              <span data-l="Produkt"><b>{r.sku}</b></span>
              <span data-l="Ilość" className={r.il < 0 ? "warn" : "good"}>{r.il > 0 ? "+" : ""}{n(r.il)}</span>
              <span data-l="Opis" className="muted">{r.op}</span>
              <span data-l="Kto">{r.kto}</span>
              <span>{daSieCofnac(r) && <button className="btn small ghost" onClick={() => cofnij(r)}>↩ Cofnij</button>}</span>
            </div>
          ))}
        </div>
      )}
    </Sekcja>
  );
}
