import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { GRUPY_KOLEJNOSC, api, grupaProduktu, n } from "../api";
import { Chipy, Sekcja } from "../ui";
import type { Ctx } from "../ui";

const SZKIC = "remanent-szkic";
const czytajSzkic = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(SZKIC) || "{}");
  } catch {
    return {};
  }
};
const podkategoria = (k: string) => k.split(">").map((x) => x.trim()).filter(Boolean).at(-1) ?? "";

/** Remanent jak arkusz: wszystkie produkty z obu cenników (firma.pl + firma24.pl) i z zakupów.
 *  Szybkie filtry: grupa, podkategoria, SKU parenta (wpisz np. „26L”). Enter = następny wiersz. Liczymy w sztukach produktu bazowego. */
export default function Remanent({ dane, odswiez, info, blad }: Ctx) {
  const [ilosci, setIlosci] = useState<Record<string, string>>(czytajSzkic);
  const [grupa, setGrupa] = useState("");
  const [pod, setPod] = useState("");
  const [sku, setSku] = useState("");
  const [pokazStan, setPokazStan] = useState(false);
  const [niepoliczone, setNiepoliczone] = useState(false);
  const [uwagi, setUwagi] = useState("");
  const [czeka, setCzeka] = useState(false);
  const [remanentId, setRemanentId] = useState("");
  const [wynik, setWynik] = useState<{ sku: string; bylo: number; jest: number }[] | null>(null);
  const pola = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    try {
      localStorage.setItem(SZKIC, JSON.stringify(ilosci));
    } catch { /* szkic tylko dla wygody */ }
  }, [ilosci]);

  const wszystkie = useMemo(() => dane.produkty.filter((p) => p.liczyc).map((p) => ({ ...p, g: grupaProduktu(p), pk: podkategoria(p.kategoria) })), [dane.produkty]);
  const grupy = useMemo(() => [...new Set(wszystkie.map((p) => p.g))].sort((a, b) => GRUPY_KOLEJNOSC.indexOf(a) - GRUPY_KOLEJNOSC.indexOf(b)), [wszystkie]);
  const podkategorie = useMemo(() => [...new Set(wszystkie.filter((p) => p.g === grupa).map((p) => p.pk))].filter(Boolean).sort((a, b) => a.localeCompare(b, "pl")), [wszystkie, grupa]);
  const lista = useMemo(() => {
    const q = sku.trim().toLowerCase();
    return wszystkie
      .filter((p) => (!grupa || p.g === grupa) && (!pod || p.pk === pod) && (!q || p.sku.toLowerCase().includes(q)) && (!niepoliczone || !ilosci[p.sku]))
      .sort((a, b) => GRUPY_KOLEJNOSC.indexOf(a.g) - GRUPY_KOLEJNOSC.indexOf(b.g) || a.pk.localeCompare(b.pk, "pl") || a.sku.localeCompare(b.sku, "pl", { numeric: true }));
  }, [wszystkie, grupa, pod, sku, niepoliczone, ilosci]);
  const wpisane = Object.entries(ilosci).filter(([, v]) => v !== "");
  const policzoneWGrupie = (g: string) => wszystkie.filter((p) => p.g === g && ilosci[p.sku]).length;

  function enter(e: KeyboardEvent<HTMLInputElement>, i: number) {
    if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const cel = lista[e.key === "ArrowUp" ? i - 1 : i + 1];
    if (cel) pola.current[cel.sku]?.focus();
  }

  async function zapisz() {
    if (!wpisane.length) return blad(new Error("Wpisz co najmniej jedną naliczoną ilość."));
    if (!window.confirm(`Zapisać remanent ${wpisane.length} produktów? Różnice do stanu w systemie zapiszą się jako korekta.`)) return;
    setCzeka(true);
    try {
      const przed = Object.fromEntries(dane.produkty.map((p) => [p.sku, p.stan]));
      const r = await api<{ id: string }>("remanent", { pozycje: wpisane.map(([s, v]) => ({ sku: s, ilosc: Number(v) })), uwagi });
      setRemanentId(r.id);
      setWynik(wpisane.map(([s, v]) => ({ sku: s, bylo: przed[s] ?? 0, jest: Number(v) })).filter((x) => x.bylo !== x.jest));
      setIlosci({});
      setUwagi("");
      info("Remanent zapisany.", () => api("remanent_cofnij", { id: r.id }).then(() => { setWynik(null); setRemanentId(""); }));
      await odswiez();
    } catch (e) {
      blad(e);
    } finally {
      setCzeka(false);
    }
  }
  async function cofnijRemanent() {
    if (!window.confirm("Cofnąć cały ten remanent? Stany wrócą do tego, co było przed zapisem.")) return;
    try {
      await api("remanent_cofnij", { id: remanentId });
      info("Remanent cofnięty.");
      setWynik(null);
      setRemanentId("");
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }

  return (
    <div className="stack">
      {wynik && (
        <Sekcja tytul="Wynik remanentu" opis={wynik.length ? "Te produkty różniły się od stanu w systemie — różnica zapisała się jako korekta." : "Wszystko zgadzało się ze stanem w systemie."}
          akcje={<>
            {remanentId && <button className="btn small" onClick={cofnijRemanent}>↩ Cofnij ten remanent</button>}
            <button className="btn small ghost" onClick={() => setWynik(null)}>Zamknij</button>
          </>}>
          {wynik.length > 0 && (
            <div className="sheet compact-sheet">
              <div className="sh-row sh-head res"><span>SKU</span><span>W systemie</span><span>Naliczono</span><span>Różnica</span></div>
              {wynik.map((r) => (
                <div className="sh-row res" key={r.sku}><span><b>{r.sku}</b></span><span>{n(r.bylo)}</span><span>{n(r.jest)}</span>
                  <span className={r.jest < r.bylo ? "warn" : "good"}>{r.jest > r.bylo ? "+" : ""}{n(r.jest - r.bylo)}</span></div>
              ))}
            </div>
          )}
        </Sekcja>
      )}

      <section className="card">
        <div className="sheet-tools">
          <input className="search sku-search" placeholder="SKU parenta, np. 26L" value={sku} onChange={(e) => setSku(e.target.value)} />
          <label className="check"><input type="checkbox" checked={niepoliczone} onChange={(e) => setNiepoliczone(e.target.checked)} /> tylko niepoliczone</label>
          <label className="check"><input type="checkbox" checked={pokazStan} onChange={(e) => setPokazStan(e.target.checked)} /> pokaż stan w systemie</label>
          <span className="kb-spacer" />
          <span className="muted">Policzone: <b>{wpisane.length}</b> / {wszystkie.length}</span>
        </div>
        <div className="filters">
          <Chipy wartosci={grupy.map((g) => ({ id: g, nazwa: g, licznik: wszystkie.filter((p) => p.g === g).length }))} wybrana={grupa}
            onChange={(g) => { setGrupa(g); setPod(""); }} wszystkie="Wszystkie grupy" />
        </div>
        {grupa && podkategorie.length > 1 && (
          <div className="filters"><Chipy wartosci={podkategorie.map((k) => ({ id: k, nazwa: k }))} wybrana={pod} onChange={setPod} wszystkie={`Cała grupa ${grupa}`} /></div>
        )}
        {grupa && <p className="muted small-note">Policzone w grupie {grupa}: {policzoneWGrupie(grupa)} / {wszystkie.filter((p) => p.g === grupa).length}</p>}

        <div className={pokazStan ? "sheet with-stock" : "sheet"}>
          <div className="sh-row sh-head"><span>#</span><span>Grupa</span><span>Kategoria</span><span>SKU</span><span>Opis</span>{pokazStan && <span>W systemie</span>}<span>Naliczono</span>{pokazStan && <span>Różnica</span>}</div>
          {lista.length === 0 ? <p className="empty">Nic nie pasuje do filtrów.</p> : lista.map((p, i) => {
            const v = ilosci[p.sku] ?? "";
            const roznica = v !== "" ? Number(v) - p.stan : null;
            return (
              <div className={v !== "" ? "sh-row done" : "sh-row"} key={p.sku}>
                <span className="muted">{i + 1}</span>
                <span>{p.g}</span>
                <span className="muted">{p.pk}</span>
                <span><b>{p.sku}</b></span>
                <span className="muted sh-desc">{p.opis}</span>
                {pokazStan && <span>{n(p.stan)}</span>}
                <span>
                  <input ref={(el) => { pola.current[p.sku] = el; }} className="sh-input" inputMode="numeric" value={v}
                    onChange={(e) => setIlosci((x) => ({ ...x, [p.sku]: e.target.value.replace(/[^0-9]/g, "") }))} onKeyDown={(e) => enter(e, i)} />
                </span>
                {pokazStan && <span className={roznica === null ? "" : roznica < 0 ? "warn" : roznica > 0 ? "good" : "muted"}>{roznica === null ? "" : `${roznica > 0 ? "+" : ""}${n(roznica)}`}</span>}
              </div>
            );
          })}
        </div>
        <div className="order-foot sticky">
          {wpisane.length > 0 && <button className="btn small ghost" onClick={() => { if (window.confirm("Wyczyścić wszystkie wpisane liczby?")) setIlosci({}); }}>Wyczyść</button>}
          <input placeholder="Uwagi (np. kto liczył, która hala)" value={uwagi} onChange={(e) => setUwagi(e.target.value)} />
          <button className="btn primary" disabled={czeka || !wpisane.length} onClick={zapisz}>Zapisz remanent ({wpisane.length})</button>
        </div>
      </section>
    </div>
  );
}
