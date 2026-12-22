import { useState } from "react";
import { X } from "lucide-react";
import { api, dataKrotka, dzienTerminu, n } from "../api";
import type { Zamowienie } from "../types";
import { Etykieta, Ilosc } from "../ui";
import type { Ctx } from "../ui";

/** Hala 1: prosty Kanban — „W dostawie” (zamówione, z terminem) i „Przyjęte”. Kliknięcie dostawy otwiera wpisywanie ilości. */
export default function Przyjecie(ctx: Ctx) {
  const { dane } = ctx;
  const [otwarte, setOtwarte] = useState("");
  const wDostawie = dane.zamowienia.filter((z) => ["w_drodze", "czesciowo", "braki"].includes(z.status))
    .sort((a, b) => (a.termin || "9999").localeCompare(b.termin || "9999") || a.utworzono.localeCompare(b.utworzono));
  const przyjete = dane.zamowienia.flatMap((z) => z.przyjecia.map((p, i) => ({ z, p, nr: i + 1 })))
    .sort((a, b) => b.p.kiedy.localeCompare(a.p.kiedy)).slice(0, 20);
  const z = dane.zamowienia.find((x) => x.id === otwarte);

  async function cofnijPrzyjecie(id: string) {
    if (!window.confirm(`Cofnąć ostatnie przyjęcie zamówienia ${id}? Stan zmniejszy się o te ilości, a dostawa wróci do „W dostawie”.`)) return;
    try {
      await api("przyjecie_cofnij", { id });
      ctx.info("Przyjęcie cofnięte — dostawa wróciła do „W dostawie”.");
      await ctx.odswiez();
    } catch (e) {
      ctx.blad(e);
    }
  }

  return (
    <div className="stack">
      <p className="lead">Gdy dostawa przyjedzie: kliknij ją w „W dostawie”, policz towar i wpisz, ile naprawdę przyszło.</p>
      <div className="kb kb-two">
        <section className="kb-col c-road">
          <header><span>W dostawie</span><b>{wDostawie.length}</b></header>
          <div className="kb-cards">
            {wDostawie.length === 0 ? <p className="kb-empty">nie czekamy na żadną dostawę</p> : wDostawie.map((x) => (
              <div key={x.id} className="kb-card" onClick={() => setOtwarte(x.id)}>
                <div className="kb-top"><Etykieta d={x.dostawca} /><b>{x.id}</b>{x.status !== "w_drodze" && <span className="badge st-czesciowo">część już przyszła</span>}</div>
                <small className="muted">{x.pozycje.map((p) => `${p.sku} × ${n(Math.max(0, p.zamowiono - p.przyjeto))}`).join(", ")}</small>
                <div className="kb-meta">{x.termin ? <span>Dostawa: <b>{dzienTerminu(x.termin)}</b></span> : <span className="muted">termin nieznany</span>}</div>
                <button className="btn small primary">Przyjmij</button>
              </div>
            ))}
          </div>
        </section>
        <section className="kb-col c-green">
          <header><span>Przyjęte</span><b>{przyjete.length}</b></header>
          <div className="kb-cards">
            {przyjete.length === 0 ? <p className="kb-empty">jeszcze nic</p> : przyjete.map(({ z: x, p, nr }) => (
              <div key={`${x.id}-${nr}`} className="kb-card static">
                <div className="kb-top"><Etykieta d={x.dostawca} /><b>{x.id}</b></div>
                <small className="muted">{p.pozycje.map((q) => `${q.sku} × ${n(q.ilosc)}`).join(", ")}</small>
                <div className="kb-meta"><span>{dataKrotka(p.kiedy)}</span><span>{p.kto}</span></div>
                {nr === x.przyjecia.length && x.status !== "zamkniete" && <button className="btn small ghost" onClick={() => cofnijPrzyjecie(x.id)}>↩ Cofnij przyjęcie</button>}
              </div>
            ))}
          </div>
        </section>
      </div>
      {z && (
        <div className="modal-bg" onClick={() => setOtwarte("")}>
          <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <header className="modal-head">
              <div><h2>{z.dostawca} | {z.id}</h2><p className="muted">{z.termin ? `Dostawa: ${dzienTerminu(z.termin)}` : "Termin nieznany"}</p></div>
              <button className="icon-btn" onClick={() => setOtwarte("")} aria-label="Zamknij"><X size={18} /></button>
            </header>
            <FormularzPrzyjecia z={z} {...ctx} onGotowe={() => setOtwarte("")} />
          </div>
        </div>
      )}
    </div>
  );
}

function FormularzPrzyjecia({ z, dane, odswiez, info, blad, onGotowe }: Ctx & { z: Zamowienie; onGotowe: () => void }) {
  const reszta = (p: Zamowienie["pozycje"][number]) => Math.max(0, p.zamowiono - p.przyjeto);
  const [ilosci, setIlosci] = useState<Record<string, string>>(() => Object.fromEntries(z.pozycje.map((p) => [p.sku, String(reszta(p))])));
  const [czeka, setCzeka] = useState(false);
  const opis = (sku: string) => dane.produkty.find((p) => p.sku === sku)?.opis ?? "";
  const mniej = z.pozycje.some((p) => Number(ilosci[p.sku] || 0) < reszta(p));

  async function zapisz() {
    setCzeka(true);
    try {
      const r = await api<{ zamowienie: Zamowienie }>("przyjmij", { id: z.id, pozycje: z.pozycje.map((p) => ({ sku: p.sku, ilosc: Number(ilosci[p.sku] || 0) })), koniec: true });
      info(r.zamowienie.status === "przyjete" ? "Dostawa przyjęta w całości." : "Zapisane. osoba od zakupów dostała informację, że przyszło mniej — ona zdecyduje, czy reszta dojedzie.",
        () => api("przyjecie_cofnij", { id: z.id }));
      onGotowe();
      await odswiez();
    } catch (e) {
      blad(e);
    } finally {
      setCzeka(false);
    }
  }

  return (
    <div className="receive">
      <div className="rows compact">
        <div className="row head rcv-row"><span>Produkt</span><span>Czekamy na</span><span>Przyszło</span></div>
        {z.pozycje.map((p) => (
          <div className="row rcv-row" key={p.sku}>
            <span className="prod"><b>{p.sku}</b><small>{opis(p.sku)}</small></span>
            <span data-l="Czekamy na">{n(reszta(p))}{p.przyjeto > 0 && <small className="muted"> (już przyszło {n(p.przyjeto)})</small>}</span>
            <span data-l="Przyszło"><Ilosc value={ilosci[p.sku] ?? ""} onChange={(v) => setIlosci((x) => ({ ...x, [p.sku]: v }))} /></span>
          </div>
        ))}
      </div>
      {z.uwagi && <p className="muted">Uwagi zakupów: {z.uwagi}</p>}
      {mniej && <p className="note">Wpisujesz mniej, niż czekamy. Zapisz tyle, ile naprawdę przyszło — osoba od zakupów dostanie informację i sama zdecyduje, czy reszta jeszcze dojedzie.</p>}
      <div className="order-foot"><button className="btn primary" disabled={czeka} onClick={zapisz}>Zapisz przyjęcie</button></div>
    </div>
  );
}
