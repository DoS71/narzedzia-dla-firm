import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft, Check, CircleCheck, Copy, ExternalLink, Hourglass, LoaderCircle, Mail, Package, RefreshCw, Send,
  Sparkles, StickyNote, TriangleAlert, Undo2, UserRound,
} from "lucide-react";
import { api, BladApi, bezpiecznyLink, dataCzas, ileTemu, nazwaKanalu, nowyKlucz, NAZWY_KOLEJEK, NAZWY_STATUSOW, type Status, type Szczegoly, type Uzytkownik, type Wiadomosc } from "./api";
import { Kanal, Modal, useInterval, useToast } from "./wspolne";

const emailOk = (s: string) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(s.trim());

export function RozmowaWidok({ user, onZmiana }: { user: Uzytkownik; onZmiana: () => void }) {
  const { id } = useParams();
  const toast = useToast();
  const [dane, setDane] = useState<Szczegoly | null>(null);
  const [blad, setBlad] = useState("");
  const [tekst, setTekst] = useState("");
  const [zapis, setZapis] = useState<"" | "zapisywanie" | "zapisano">("");
  const [zamknijPo, setZamknijPo] = useState(false);
  const [okno, setOkno] = useState<null | "wyslij" | "reczna" | "zamknij">(null);
  const [czeka, setCzeka] = useState(false);
  const [notatka, setNotatka] = useState("");
  const [notatkaZamk, setNotatkaZamk] = useState("");
  const klucz = useRef("");
  const ostatniZapis = useRef<string | null>(null);
  const zaladowano = useRef<string | undefined>(undefined);

  const przyjmij = useCallback((d: Szczegoly, nadpiszTekst = false) => {
    setDane(d);
    if (nadpiszTekst || zaladowano.current !== id) {
      const start = d.rozmowa.szkic_operatora ?? d.rozmowa.szkic_ai ?? "";
      setTekst(start);
      ostatniZapis.current = d.rozmowa.szkic_operatora ?? d.rozmowa.szkic_ai ?? "";
      zaladowano.current = id;
    }
  }, [id]);
  const pobierz = useCallback(() => api<Szczegoly>("rozmowa", { query: { id } }).then((d) => { przyjmij(d); setBlad(""); }, (e: Error) => setBlad(e.message)), [id, przyjmij]);
  useEffect(() => { setDane(null); zaladowano.current = undefined; pobierz(); }, [pobierz]);
  useInterval(pobierz, 45000);

  // Szkic operatora zapisuje się sam, 1,5 s po ostatnim naciśnięciu klawisza —
  // druga osoba otwierająca rozmowę zobaczy, co już napisano.
  useEffect(() => {
    if (!dane || ostatniZapis.current === null || tekst === ostatniZapis.current) return;
    setZapis("zapisywanie");
    const t = window.setTimeout(() => {
      api("szkic", { body: { id: dane.rozmowa.id, tresc: tekst } }).then(() => { ostatniZapis.current = tekst; setZapis("zapisano"); }, () => setZapis(""));
    }, 1500);
    return () => window.clearTimeout(t);
  }, [tekst, dane]);

  const akcja = async (nazwa: string, body: Record<string, unknown>, ok?: string, nadpisz = false) => {
    setCzeka(true);
    try {
      const d = await api<Szczegoly>(nazwa, { body: { id: dane!.rozmowa.id, ...body } });
      przyjmij(d, nadpisz);
      if (ok) toast("ok", ok);
      onZmiana();
      return true;
    } catch (e) {
      toast("error", (e as BladApi).message);
      pobierz();
      return false;
    } finally { setCzeka(false); }
  };

  if (blad && !dane) return <main className="page"><Link to="/do_odpisania" className="back"><ArrowLeft size={15} /> Wróć</Link><div className="alert error"><TriangleAlert size={16} /><span>{blad}</span></div></main>;
  if (!dane) return <main className="page"><div className="empty"><LoaderCircle className="spin" /></div></main>;
  const { rozmowa: r, wiadomosci, zdarzenia, uzytkownicy } = dane;
  const mail = r.kanal_odpowiedzi === "mail" && emailOk(r.do_kogo);
  const meta = r.meta as Record<string, string | number | boolean | undefined>;
  const temat = r.temat_odpowiedzi || (/^\s*(re|odp|aw)\s*:/i.test(r.temat) ? r.temat : `Re: ${r.temat}`);
  const zmienionySzkic = r.szkic_ai && tekst.trim() !== r.szkic_ai.trim();
  const otworzWyslij = () => { if (!tekst.trim()) return toast("error", "Odpowiedź jest pusta."); klucz.current = nowyKlucz(); setOkno(mail ? "wyslij" : "reczna"); };

  const wyslij = async () => {
    setCzeka(true);
    try {
      const d = await api<Szczegoly>(mail ? "wyslij" : "zapisz_reczna", { body: { id: r.id, tresc: tekst.trim(), klucz: klucz.current, zamknij: zamknijPo } });
      setOkno(null);
      przyjmij(d, true);
      setTekst(""); ostatniZapis.current = "";
      setZamknijPo(false);
      toast("ok", mail ? `Wysłano do ${r.do_kogo}.` : "Zapisano odpowiedź z panelu platformy.");
      onZmiana();
    } catch (e) {
      setOkno(null);
      toast("error", (e as BladApi).message);
      pobierz();
    } finally { setCzeka(false); }
  };

  const zmienStatus = (status: Status, tekstOk: string, notatkaTxt = "") => akcja("zmien_status", { status, notatka: notatkaTxt }, tekstOk);

  return (
    <main className="page">
      <Link to={`/${r.status}`} className="back"><ArrowLeft size={15} /> {NAZWY_STATUSOW[r.status]}</Link>
      <div className="conv-head">
        <div className="grow" style={{ minWidth: 260 }}>
          <h2>{r.temat || "(bez tematu)"}</h2>
          <div className="row">
            <span className={`chip ${r.status === "do_odpisania" ? "accent" : r.status === "w_trakcie" ? "blue" : "green"}`}>{NAZWY_STATUSOW[r.status]}</span>
            <Kanal kanal={r.kanal} />
            {r.rodzaj && <span className="chip red">{r.rodzaj === "reklamacja" ? "Reklamacja" : "Zwrot"}</span>}
            {r.kolejka && r.status !== "zamknieta" && <span className="chip">{NAZWY_KOLEJEK[r.kolejka] ?? r.kolejka}</span>}
            {r.status === "do_odpisania" && <span className="muted" style={{ fontSize: 12 }}>czeka {ileTemu(r.ostatnia_wiadomosc)}</span>}
          </div>
        </div>
        <div className="conv-actions">
          <select className="select" style={{ width: 170 }} value={r.przypisana_do ?? ""} disabled={czeka} aria-label="Przypisana osoba"
            onChange={(e) => akcja("przypisz", { user_id: e.target.value ? Number(e.target.value) : null }, "Zmieniono przypisanie.")}>
            <option value="">Nieprzypisana</option>
            {uzytkownicy.map((u) => <option key={u.id} value={u.id}>{u.nazwa}</option>)}
          </select>
          {r.przypisana_do !== user.id && <button className="btn" disabled={czeka} onClick={() => akcja("przypisz", { user_id: user.id }, "Rozmowa przypisana do Ciebie.")}><UserRound size={15} /> Biorę</button>}
          {r.status === "do_odpisania" && <button className="btn" disabled={czeka} onClick={() => zmienStatus("w_trakcie", "Przeniesiono do „W trakcie”.")} title="Np. załatwione telefonicznie, czekamy na klienta"><Hourglass size={15} /> W trakcie</button>}
          {r.status === "w_trakcie" && <button className="btn" disabled={czeka} onClick={() => zmienStatus("do_odpisania", "Wróciło do odpisania.")}><Undo2 size={15} /> Do odpisania</button>}
          {r.status !== "zamknieta"
            ? <button className="btn primary" disabled={czeka} onClick={() => { setNotatkaZamk(""); setOkno("zamknij"); }}><CircleCheck size={15} /> Zamknij rozmowę</button>
            : <button className="btn" disabled={czeka} onClick={() => zmienStatus("do_odpisania", "Rozmowa otwarta ponownie.")}><RefreshCw size={15} /> Otwórz ponownie</button>}
        </div>
      </div>

      <div className="conv-grid">
        <div>
          <div className="card thread">
            {wiadomosci.length === 0 && <div className="empty">Brak wiadomości.</div>}
            {wiadomosci.map((w) => <Dymek key={w.id} w={w} czeka={czeka} onOznacz={(wyslana) => akcja("oznacz_wysylke", { wiadomosc_id: w.id, wyslana }, wyslana ? "Oznaczono jako wysłaną." : "Oznaczono: nie wyszła.")} />)}
          </div>

          <div className="card composer">
            <div className="composer-head">
              <h3>{mail ? <Mail size={15} /> : <ExternalLink size={15} />} Odpowiedź</h3>
              {mail
                ? <div className="route">Od <strong>{r.konto}</strong> → do <strong>{r.do_kogo}</strong></div>
                : <div className="route">Odpowiedź w panelu <strong>{nazwaKanalu(r.kanal)}</strong></div>}
              <span className="grow" />
              {r.szkic_ai && zmienionySzkic && <button className="btn small" onClick={() => setTekst(r.szkic_ai)}><Sparkles size={13} /> Wstaw szkic AI</button>}
            </div>
            {r.test && (
              <div className="alert warn" style={{ marginBottom: 12 }}>
                <TriangleAlert size={16} />
                <span><strong>Sprawa z importu testowego.</strong> To prawdziwa, stara wiadomość klienta z arkusza — wysyłka i zapis odpowiedzi są wyłączone, żeby nic nie poszło do klienta. Szkic, notatki, przypisanie i zamykanie działają normalnie.</span>
              </div>
            )}
            {!mail && (
              <div className="alert info" style={{ marginBottom: 12 }}>
                <ExternalLink size={16} />
                <span>{r.kanal_odpowiedzi === "mail" ? "Brak poprawnego adresu e-mail klienta. " : ""}Na tę sprawę odpowiada się <strong>w panelu platformy</strong>: skopiuj tekst, otwórz sprawę, wklej i wyślij tam. Potem kliknij <strong>„Zapisz jako wysłaną”</strong> — automat będzie wiedział o tej odpowiedzi przy następnym szkicu.</span>
              </div>
            )}
            {r.szkic_ai && !tekst && <p className="muted" style={{ margin: "0 0 8px" }}>Szkic AI jest dostępny — kliknij „Wstaw szkic AI”.</p>}
            <textarea className="textarea" value={tekst} onChange={(e) => setTekst(e.target.value)} placeholder={r.szkic_ai ? "" : "Automat nie przygotował szkicu — napisz odpowiedź."}
              onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") otworzWyslij(); }} aria-label="Treść odpowiedzi" />
            <div className="composer-foot">
              {!mail && <button className="btn" onClick={() => navigator.clipboard?.writeText(tekst).then(() => toast("ok", "Skopiowano tekst."))}><Copy size={15} /> Kopiuj tekst</button>}
              {!mail && bezpiecznyLink(r.link_panel) && <a className="btn" href={bezpiecznyLink(r.link_panel)} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> Otwórz w panelu {nazwaKanalu(r.kanal)}</a>}
              <label className="check"><input type="checkbox" checked={zamknijPo} onChange={(e) => setZamknijPo(e.target.checked)} /> zamknij rozmowę po {mail ? "wysłaniu" : "zapisaniu"}</label>
              <span className="grow" />
              <span className="saved">{zapis === "zapisywanie" ? "zapisywanie szkicu…" : zapis === "zapisano" ? "szkic zapisany" : ""}</span>
              <button className="btn primary" disabled={czeka || !tekst.trim() || !!r.test} onClick={otworzWyslij}>
                {mail ? <><Send size={15} /> Wyślij</> : <><Check size={15} /> Zapisz jako wysłaną</>}
              </button>
            </div>
          </div>
        </div>

        <aside className="side">
          {(r.instrukcja || (r.powody && r.powody !== "—") || meta.brak_wiedzy || meta.zmiana_zewnetrzna || meta.obietnica) && (
            <div className="card card-pad">
              <h3><Sparkles size={15} /> Co zrobić</h3>
              {r.instrukcja && <div className="instr">{r.instrukcja}</div>}
              {r.powody && r.powody !== "—" && <p className="muted" style={{ margin: "10px 0 0", fontSize: 12.5 }}><strong style={{ color: "var(--text-2)" }}>Dlaczego do człowieka:</strong> {r.powody}</p>}
              {meta.obietnica && <div className="alert warn" style={{ marginTop: 10 }}><TriangleAlert size={15} /><span>Szkic obiecuje: <strong>{String(meta.obietnica)}</strong>{meta.obietnica_termin ? ` (${meta.obietnica_termin})` : ""}. Sprawdź, czy da się dotrzymać.</span></div>}
              {meta.zmiana_zewnetrzna && <div className="alert warn" style={{ marginTop: 10 }}><TriangleAlert size={15} /><span>Automat chciał zmienić w SellAsist: <strong>{String(meta.zmiana_zewnetrzna)}</strong>. {meta.zmiana_decyzja ? String(meta.zmiana_decyzja) : ""}</span></div>}
              {meta.brak_wiedzy && <p className="muted" style={{ margin: "10px 0 0", fontSize: 12.5 }}>Automatowi zabrakło wiedzy: {String(meta.brak_wiedzy)}</p>}
            </div>
          )}

          <div className="card card-pad">
            <h3><Package size={15} /> Zamówienie</h3>
            {r.zamowienie ? <Zamowienie z={r.zamowienie} /> : <p className="muted" style={{ margin: 0 }}>Automat nie znalazł zamówienia w SellAsist{r.order_id ? ` (#${r.order_id})` : ""}.{Array.isArray(meta.kandydaci) ? " Pasujące: " + (meta.kandydaci as unknown as { id: string }[]).map((k) => "#" + k.id).join(", ") : ""}</p>}
          </div>

          <div className="card card-pad">
            <h3><Mail size={15} /> Sprawa</h3>
            <dl className="facts">
              <div><dt>Kanał</dt><dd>{nazwaKanalu(r.kanal)}{r.konto_platformy ? ` · ${r.konto_platformy}` : ""}</dd></div>
              <div><dt>Klient</dt><dd>{r.klient || "—"}</dd></div>
              <div><dt>Skrzynka</dt><dd>{r.konto || "—"}</dd></div>
              <div><dt>Odpowiedź</dt><dd>{r.kanal_odpowiedzi === "panel" ? (bezpiecznyLink(r.link_panel) ? <a href={bezpiecznyLink(r.link_panel)} target="_blank" rel="noopener noreferrer">panel platformy</a> : "panel platformy") : r.do_kogo || "—"}</dd></div>
              {meta.intencja && <div><dt>Intencja AI</dt><dd>{String(meta.intencja)}{typeof meta.pewnosc === "number" ? ` · pewność ${Math.round(meta.pewnosc * 100)}%` : ""}</dd></div>}
              {meta.ma_zalaczniki && <div><dt>Załączniki</dt><dd>tak — zobacz w skrzynce {r.konto}</dd></div>}
              <div><dt>W panelu od</dt><dd>{dataCzas(r.utworzono)}</dd></div>
              <div><dt>Sprawa</dt><dd className="mono" style={{ fontSize: 11 }}>{r.sprawa_id}</dd></div>
            </dl>
          </div>

          <div className="card card-pad">
            <h3><StickyNote size={15} /> Notatki i historia</h3>
            <div className="row" style={{ alignItems: "stretch", marginBottom: 12 }}>
              <input className="input grow" placeholder="Notatka wewnętrzna (klient jej nie widzi)" value={notatka} onChange={(e) => setNotatka(e.target.value)}
                onKeyDown={async (e) => { if (e.key === "Enter" && notatka.trim()) { if (await akcja("notatka", { tresc: notatka.trim() })) setNotatka(""); } }} />
              <button className="btn" disabled={czeka || !notatka.trim()} onClick={async () => { if (await akcja("notatka", { tresc: notatka.trim() })) setNotatka(""); }}>Dodaj</button>
            </div>
            <div className="timeline">
              {zdarzenia.map((z) => (
                <div key={z.id} className={`tl ${z.typ}`}><i /><div>{z.opis}<small>{dataCzas(z.utworzono)}{z.kto ? ` · ${z.kto}` : " · automat"}</small></div></div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {okno === "wyslij" && (
        <Modal tytul="Wysłać odpowiedź?" onClose={() => !czeka && setOkno(null)}>
          <p>Od <strong>{r.konto}</strong> do <strong>{r.do_kogo}</strong><br /><span className="muted">Temat: {temat}</span></p>
          <div className="preview">{tekst.trim()}</div>
          {!zmienionySzkic && meta.obietnica && <div className="alert warn" style={{ marginTop: 12 }}><TriangleAlert size={15} /><span>Wysyłasz szkic z obietnicą: {String(meta.obietnica)}.</span></div>}
          <label className="check" style={{ marginTop: 12 }}><input type="checkbox" checked={zamknijPo} onChange={(e) => setZamknijPo(e.target.checked)} /> zamknij rozmowę po wysłaniu</label>
          <div className="modal-foot">
            <button className="btn ghost" disabled={czeka} onClick={() => setOkno(null)}>Popraw</button>
            <button className="btn primary" disabled={czeka} onClick={wyslij} autoFocus>{czeka ? <LoaderCircle size={15} className="spin" /> : <Send size={15} />} Wyślij teraz</button>
          </div>
        </Modal>
      )}
      {okno === "reczna" && (
        <Modal tytul="Zapisać jako wysłaną w panelu?" onClose={() => !czeka && setOkno(null)}>
          <p>Potwierdź, że ta odpowiedź <strong>już poszła</strong> w panelu {nazwaKanalu(r.kanal)}. Panel jej nie wyśle — tylko zapisze w historii rozmowy i w arkuszu.</p>
          <div className="preview">{tekst.trim()}</div>
          <label className="check" style={{ marginTop: 12 }}><input type="checkbox" checked={zamknijPo} onChange={(e) => setZamknijPo(e.target.checked)} /> zamknij rozmowę</label>
          <div className="modal-foot">
            <button className="btn ghost" disabled={czeka} onClick={() => setOkno(null)}>Anuluj</button>
            <button className="btn primary" disabled={czeka} onClick={wyslij}>{czeka ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />} Tak, wysłana</button>
          </div>
        </Modal>
      )}
      {okno === "zamknij" && (
        <Modal tytul="Zamknąć rozmowę?" onClose={() => !czeka && setOkno(null)}>
          <p>Rozmowa trafi do „Zamknięte”. Jeśli klient napisze ponownie, wróci do „Do odpisania”.{tekst.trim() && r.status === "do_odpisania" ? " Klient nie dostał jeszcze odpowiedzi z panelu." : ""}</p>
          <label className="field"><span>Notatka (opcjonalnie) — np. „załatwione telefonicznie”</span>
            <input className="input" value={notatkaZamk} onChange={(e) => setNotatkaZamk(e.target.value)} autoFocus /></label>
          <div className="modal-foot">
            <button className="btn ghost" disabled={czeka} onClick={() => setOkno(null)}>Anuluj</button>
            <button className="btn primary" disabled={czeka} onClick={async () => { if (await zmienStatus("zamknieta", "Rozmowa zamknięta.", notatkaZamk.trim())) setOkno(null); }}><CircleCheck size={15} /> Zamknij</button>
          </div>
        </Modal>
      )}
    </main>
  );
}

function Dymek({ w, czeka, onOznacz }: { w: Wiadomosc; czeka: boolean; onOznacz: (wyslana: boolean) => void }) {
  const kto = w.kierunek === "in" ? "Klient"
    : w.zrodlo === "reczna" ? `Odpowiedź w panelu platformy${w.autor ? ` · ${w.autor}` : ""}`
    : w.zrodlo === "historia" ? "Nasza odpowiedź" : `Wysłano z panelu${w.autor ? ` · ${w.autor}` : ""}`;
  return (
    <div className={`msg ${w.kierunek}${w.zrodlo === "historia" ? " hist" : ""}`}>
      <div className="msg-head">
        <strong>{kto}</strong><span>{dataCzas(w.utworzono)}</span>
        {w.zrodlo === "historia" && <span className="chip">z arkusza</span>}
        {w.status === "wyslane" && w.zrodlo === "panel" && <span className="chip green"><Check /> wysłano</span>}
        {w.status === "wysylanie" && <span className="chip yellow"><LoaderCircle className="spin" /> wysyłanie</span>}
        {w.status === "blad" && <span className="chip red">nie wyszła</span>}
        {w.status === "nieznany" && <span className="chip yellow">nie wiadomo, czy wyszła</span>}
      </div>
      {w.temat && w.kierunek === "in" && <div className="msg-subject">{w.temat}</div>}
      <div className="msg-body">{w.tresc}</div>
      {w.status === "nieznany" && (
        <div className="alert warn msg-error">
          <TriangleAlert size={15} />
          <div className="grow">
            <div>n8n nie potwierdził wysyłki. Sprawdź folder <strong>„Wysłane”</strong> na skrzynce i oznacz wynik. <strong>Nie wysyłaj ponownie, zanim nie sprawdzisz</strong> — klient dostałby dwa maile.</div>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn small" disabled={czeka} onClick={() => onOznacz(true)}><Check size={13} /> Jest w „Wysłanych”</button>
              <button className="btn small" disabled={czeka} onClick={() => onOznacz(false)}>Nie wyszła</button>
            </div>
          </div>
        </div>
      )}
      {w.status === "blad" && w.blad && <div className="alert error msg-error"><TriangleAlert size={15} /><span>{w.blad} Tekst jest nadal w polu odpowiedzi — możesz wysłać ponownie.</span></div>}
      {w.status === "reczna" && w.blad && <div className="alert warn msg-error"><TriangleAlert size={15} /><span>{w.blad}</span></div>}
    </div>
  );
}

function Zamowienie({ z }: { z: NonNullable<Szczegoly["rozmowa"]["zamowienie"]> }) {
  return (
    <dl className="facts">
      <div><dt>Numer</dt><dd className="mono">#{z.id}</dd></div>
      {z.status_zamowienia && <div><dt>Status</dt><dd>{z.status_zamowienia}{z.spor ? " · SPÓR" : ""}</dd></div>}
      {z.data && <div><dt>Data</dt><dd>{z.data}</dd></div>}
      {z.konto && <div><dt>Konto</dt><dd>{z.konto}</dd></div>}
      <div><dt>Przesyłka</dt><dd>{z.numer_przesylki ? (bezpiecznyLink(z.link_sledzenia) ? <a href={bezpiecznyLink(z.link_sledzenia)} target="_blank" rel="noopener noreferrer">{z.numer_przesylki}</a> : z.numer_przesylki) : "brak numeru"}{z.przewoznik ? ` · ${z.przewoznik}` : ""}</dd></div>
      {z.status_przesylki && <div><dt>Stan paczki</dt><dd>{z.status_przesylki}</dd></div>}
      {z.punkt_odbioru && <div><dt>Punkt odbioru</dt><dd>{z.punkt_odbioru}</dd></div>}
      {(z.liczba_paczek ?? 0) > 1 && <div><dt>Paczek</dt><dd>{z.liczba_paczek}</dd></div>}
      <div><dt>Faktura</dt><dd>{z.faktura_numer || "—"}</dd></div>
      {z.oplacone !== undefined && z.oplacone !== null && <div><dt>Płatność</dt><dd>{z.pobranie ? "pobranie" : z.oplacone ? "opłacone" : "nieopłacone"}</dd></div>}
      {z.pozycje && z.pozycje.length > 0 && <div><dt>Pozycje</dt><dd><ul className="items-list" style={{ margin: 0 }}>{z.pozycje.map((p, i) => <li key={i}>{p}</li>)}</ul></dd></div>}
    </dl>
  );
}
