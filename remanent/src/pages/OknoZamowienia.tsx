import { useEffect, useState } from "react";
import { Copy, Mail, X } from "lucide-react";
import { STATUS_ZAMOWIENIA, api, dataKrotka, dzienTerminu, n } from "../api";
import type { Zamowienie } from "../types";
import type { Ctx } from "../ui";

/** Treść maila do dostawcy — zawsze z prośbą o termin dostawy. */
function trescMaila(z: Zamowienie, opis: (sku: string) => string, podpis: string) {
  const pozycje = z.pozycje.map((p, i) => `${i + 1}. ${opis(p.sku) || p.sku} (${p.sku}) — ${n(p.zamowiono)} szt.`).join("\n");
  return {
    temat: `Zamówienie firma ${z.id} — ${z.dostawca}`,
    tresc: `Dzień dobry,

prosimy o przyjęcie zamówienia firmy firma na poniższe pozycje:

${pozycje}
${z.uwagi ? `\nUwagi: ${z.uwagi}\n` : ""}
Prosimy o potwierdzenie przyjęcia zamówienia oraz informację, kiedy planowana jest dostawa (dokładna data).

Pozdrawiamy,
${podpis}
firma`,
  };
}

/** Okno zamówienia: pozycje, mail do dostawcy (w trakcie), termin dostawy i decyzje (zamówione / braki). */
export default function OknoZamowienia({ z, dane, odswiez, info, blad, onClose }: Ctx & { z: Zamowienie; onClose: () => void }) {
  const [czeka, setCzeka] = useState(false);
  const [termin, setTermin] = useState(z.termin ?? "");
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const opis = (sku: string) => dane.produkty.find((p) => p.sku === sku)?.opis ?? "";
  const mail = trescMaila(z, opis, dane.user.imie);
  const email = dane.ustawienia.dostawcy.find((d) => d.nazwa.toLowerCase() === z.dostawca.toLowerCase())?.email ?? "";

  async function akcja(a: string, tekst: string, extra: Record<string, unknown> = {}, zamknij = true) {
    if (a === "usun" && !window.confirm(`Usunąć zamówienie ${z.id}?`)) return;
    setCzeka(true);
    try {
      await api("zamowienie", { id: z.id, akcja: a, ...extra });
      // Akcja odwrotna do pokazania w dymku „Cofnij”.
      const odwrotna: Record<string, Record<string, unknown>> = {
        wyslane: { akcja: "cofnij_wyslane" }, cofnij_wyslane: { akcja: "wyslane" }, zamknij: { akcja: "otworz" },
        czekaj: { akcja: "braki" }, termin: { akcja: "termin", termin: z.termin ?? "" },
      };
      const cofnij = odwrotna[a];
      info(tekst, cofnij ? () => api("zamowienie", { id: z.id, ...cofnij }) : undefined);
      if (zamknij) onClose();
      await odswiez();
    } catch (e) {
      blad(e);
    } finally {
      setCzeka(false);
    }
  }
  async function kopiuj() {
    try {
      await navigator.clipboard.writeText(`${mail.temat}\n\n${mail.tresc}`);
      info("Treść maila skopiowana — wklej ją w poczcie.");
    } catch {
      blad(new Error("Nie udało się skopiować — zaznacz tekst ręcznie."));
    }
  }

  const otwarte = ["w_drodze", "czesciowo", "braki"].includes(z.status);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <h2>{z.dostawca} | {z.id}</h2>
            <p className="muted">Utworzone {dataKrotka(z.utworzono)} przez {z.kto}{z.wyslano ? ` | wysłane ${dataKrotka(z.wyslano)}` : ""}</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Zamknij"><X size={18} /></button>
        </header>
        <p><span className={`badge st-${z.status}`}>{STATUS_ZAMOWIENIA[z.status]}</span>
          {z.termin && <span className="muted"> | dostawa: <b>{dzienTerminu(z.termin)}</b></span>}</p>

        {z.status === "w_trakcie" && (
          <div className="mail">
            <div className="mail-head"><b>Mail do dostawcy</b>
              <span className="btns">
                <button className="btn small" onClick={kopiuj}><Copy size={14} /> Kopiuj</button>
                <a className="btn small" href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(mail.temat)}&body=${encodeURIComponent(mail.tresc)}`}><Mail size={14} /> Otwórz w poczcie</a>
              </span>
            </div>
            <p className="muted mail-subject">Do: <b>{email || "brak adresu — uzupełnij w Ustawieniach → Dostawcy"}</b> | Temat: {mail.temat}</p>
            <pre className="mail-body">{mail.tresc}</pre>
          </div>
        )}

        <div className="rows compact">
          <div className="row head po-row"><span>Produkt</span><span>Zamówiono</span><span>Przyszło</span><span>Brakuje</span></div>
          {z.pozycje.map((p) => (
            <div className="row po-row" key={p.sku}>
              <span className="prod"><b>{p.sku}</b><small>{opis(p.sku)}</small></span>
              <span data-l="Zamówiono">{n(p.zamowiono)}</span>
              <span data-l="Przyszło">{p.przyjeto ? n(p.przyjeto) : "—"}</span>
              <span data-l="Brakuje" className={p.przyjeto && p.przyjeto < p.zamowiono ? "warn" : ""}>{p.przyjeto && p.przyjeto < p.zamowiono ? n(p.zamowiono - p.przyjeto) : "—"}</span>
            </div>
          ))}
        </div>
        {z.przyjecia.length > 0 && <p className="muted">Przyjęcia: {z.przyjecia.map((x, i) => `${i + 1}) ${dataKrotka(x.kiedy)} – ${x.kto}`).join(" | ")}</p>}

        {otwarte && (
          <div className={z.termin ? "termin" : "termin missing"}>
            <span>{z.termin ? "Termin dostawy" : "Brak terminu dostawy — wpisz, gdy dostawca odpowie"}</span>
            <input type="date" value={termin} onChange={(e) => setTermin(e.target.value)} />
            <button className="btn small primary" disabled={czeka || termin === (z.termin ?? "")} onClick={() => akcja("termin", termin ? "Termin dostawy zapisany." : "Termin usunięty.", { termin }, false)}>Zapisz termin</button>
          </div>
        )}

        <div className="order-foot">
          {z.status === "w_trakcie" && <>
            <button className="btn" disabled={czeka} onClick={() => akcja("cofnij", "Cofnięte — produkty wróciły do „Zamówić już”.")}>↩ Cofnij do „Zamówić już”</button>
            <button className="btn primary" disabled={czeka} onClick={() => akcja("wyslane", "Zamówione — jest w „W drodze”. Wpisz termin, gdy dostawca odpowie.")}>Mail wysłany — zamówione</button>
          </>}
          {z.status === "zamkniete" && <button className="btn" disabled={czeka} onClick={() => akcja("otworz", "Zamówienie otwarte ponownie — czekamy na resztę.")}>↩ Otwórz ponownie</button>}
          {z.status === "czesciowo" && z.przyjecia.length > 0 && <button className="btn small ghost" disabled={czeka} onClick={() => akcja("braki", "Wróciło do „przyszło mniej” — zdecyduj jeszcze raz.")}>↩ Cofnij „reszta dojedzie”</button>}
          {z.status === "braki" && <>
            <button className="btn" disabled={czeka} onClick={() => akcja("czekaj", "Reszta wraca do „W drodze”.")}>Reszta jeszcze dojedzie</button>
            <button className="btn primary" disabled={czeka} onClick={() => akcja("zamknij", "Zamówienie zamknięte.")}>Reszty nie będzie — zamknij</button>
          </>}
          {(z.status === "w_drodze" || z.status === "czesciowo") && <>
            {z.przyjecia.length === 0 && <button className="btn small ghost" disabled={czeka} onClick={() => akcja("usun", "Zamówienie usunięte.")}>Usuń (pomyłka)</button>}
            {z.status === "w_drodze" && z.przyjecia.length === 0 && <button className="btn small" disabled={czeka} onClick={() => akcja("cofnij_wyslane", "Cofnięte do „W trakcie zamówienia”.")}>↩ Cofnij do „W trakcie”</button>}
            <button className="btn small" disabled={czeka} onClick={() => akcja("zamknij", "Zamówienie zamknięte.")}>Zamknij — reszty nie będzie</button>
          </>}
        </div>
      </div>
    </div>
  );
}
