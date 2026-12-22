import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CircleCheck, FlaskConical, KeyRound, LoaderCircle, Plug, ShieldCheck, TriangleAlert, Users } from "lucide-react";
import { api, BladApi, dataCzas, ileTemu, type Uzytkownik } from "./api";
import { KopiujPole, Modal, useToast } from "./wspolne";

type Konto = Uzytkownik & { aktywny: boolean; authenticator: boolean; ostatnie_logowanie: string | null };
type Polaczenia = { n8n_webhook_url: string; n8n_webhook_sekret: boolean; n8n_token: boolean; ostatni_ingest: string | null; ostatni_test: string | null; adres_ingest: string; konta_nadawcze: string[]; baza: string };

export function Ustawienia({ user }: { user: Uzytkownik }) {
  const admin = user.rola === "admin";
  const [tab, setTab] = useState<"konto" | "osoby" | "n8n" | "import">("konto");
  return (
    <main className="page">
      <div className="page-head"><div><h2>Ustawienia</h2><p>{admin ? "Twoje konto, konta zespołu i połączenie z n8n." : "Twoje konto."}</p></div></div>
      <div className="tabs">
        <button className={`tab${tab === "konto" ? " active" : ""}`} onClick={() => setTab("konto")}>Moje konto</button>
        {admin && <button className={`tab${tab === "osoby" ? " active" : ""}`} onClick={() => setTab("osoby")}>Konta zespołu</button>}
        {admin && <button className={`tab${tab === "n8n" ? " active" : ""}`} onClick={() => setTab("n8n")}>Połączenie z n8n</button>}
        {admin && <button className={`tab${tab === "import" ? " active" : ""}`} onClick={() => setTab("import")}>Import testowy</button>}
      </div>
      <div className="settings-grid">
        {tab === "konto" && <MojeKonto />}
        {tab === "osoby" && admin && <Osoby user={user} />}
        {tab === "n8n" && admin && <N8n />}
        {tab === "import" && admin && <ImportTestowy />}
      </div>
    </main>
  );
}

function MojeKonto() {
  const toast = useToast();
  const [f, setF] = useState({ stare: "", nowe: "", powtorz: "" });
  const [czeka, setCzeka] = useState(false);
  const zapisz = async (e: FormEvent) => {
    e.preventDefault();
    if (f.nowe !== f.powtorz) return toast("error", "Nowe hasła się różnią.");
    setCzeka(true);
    try { await api("moje_haslo", { body: { stare: f.stare, nowe: f.nowe } }); setF({ stare: "", nowe: "", powtorz: "" }); toast("ok", "Hasło zmienione. Zaufane urządzenia trzeba zalogować ponownie."); }
    catch (err) { toast("error", (err as BladApi).message); }
    finally { setCzeka(false); }
  };
  return (
    <form className="card card-pad" onSubmit={zapisz}>
      <h3><KeyRound size={15} /> Zmiana hasła</h3>
      <div className="form-grid">
        <label className="field"><span>Obecne hasło</span><input className="input" type="password" autoComplete="current-password" value={f.stare} onChange={(e) => setF({ ...f, stare: e.target.value })} required /></label>
        <span />
        <label className="field"><span>Nowe hasło (min. 8 znaków)</span><input className="input" type="password" autoComplete="new-password" minLength={8} value={f.nowe} onChange={(e) => setF({ ...f, nowe: e.target.value })} required /></label>
        <label className="field"><span>Powtórz nowe hasło</span><input className="input" type="password" autoComplete="new-password" value={f.powtorz} onChange={(e) => setF({ ...f, powtorz: e.target.value })} required /></label>
      </div>
      <div className="row" style={{ marginTop: 14 }}><button className="btn primary" disabled={czeka}>Zmień hasło</button></div>
    </form>
  );
}

function Osoby({ user }: { user: Uzytkownik }) {
  const toast = useToast();
  const [konta, setKonta] = useState<Konto[] | null>(null);
  const [edycja, setEdycja] = useState<Partial<Konto> & { haslo?: string } | null>(null);
  const [czeka, setCzeka] = useState(false);
  const pobierz = useCallback(() => api<{ uzytkownicy: Konto[] }>("uzytkownicy").then((r) => setKonta(r.uzytkownicy), (e: Error) => toast("error", e.message)), [toast]);
  useEffect(() => { pobierz(); }, [pobierz]);
  const wyslij = async (akcja: string, body: Record<string, unknown>, ok: string) => {
    setCzeka(true);
    try { const r = await api<{ uzytkownicy: Konto[] }>(akcja, { body }); setKonta(r.uzytkownicy); toast("ok", ok); return true; }
    catch (e) { toast("error", (e as BladApi).message); return false; }
    finally { setCzeka(false); }
  };
  if (!konta) return <div className="card empty"><LoaderCircle className="spin" /></div>;
  return (
    <div className="card card-pad">
      <div className="row" style={{ marginBottom: 8 }}><h3 style={{ margin: 0 }}><Users size={15} /> Konta zespołu</h3><span className="grow" />
        <button className="btn small primary" onClick={() => setEdycja({ rola: "bok", aktywny: true })}>Dodaj osobę</button></div>
      <div style={{ overflowX: "auto" }}>
        <table className="table">
          <thead><tr><th>Osoba</th><th>Rola</th><th>Authenticator</th><th>Ostatnie logowanie</th><th /></tr></thead>
          <tbody>{konta.map((k) => (
            <tr key={k.id} style={{ opacity: k.aktywny ? 1 : .55 }}>
              <td><strong>{k.nazwa}</strong><div className="muted mono">{k.login}</div></td>
              <td>{k.rola === "admin" ? "administrator" : "BOK"}{!k.aktywny && <span className="chip red" style={{ marginLeft: 6 }}>wyłączone</span>}</td>
              <td>{k.authenticator ? <span className="chip green"><ShieldCheck /> podłączony</span> : <span className="chip yellow">przy następnym logowaniu</span>}</td>
              <td className="muted">{k.ostatnie_logowanie ? dataCzas(k.ostatnie_logowanie) : "jeszcze nie"}</td>
              <td style={{ textAlign: "right" }}><button className="btn small" onClick={() => setEdycja({ ...k })}>Edytuj</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {edycja && (
        <Modal tytul={edycja.id ? `Konto: ${edycja.nazwa}` : "Nowa osoba"} onClose={() => !czeka && setEdycja(null)}>
          <div className="form-grid">
            <label className="field"><span>Login</span><input className="input" value={edycja.login ?? ""} onChange={(e) => setEdycja({ ...edycja, login: e.target.value })} autoCapitalize="none" /></label>
            <label className="field"><span>Imię</span><input className="input" value={edycja.nazwa ?? ""} onChange={(e) => setEdycja({ ...edycja, nazwa: e.target.value })} /></label>
            <label className="field"><span>Rola</span>
              <select className="select" value={edycja.rola} disabled={edycja.id === user.id} onChange={(e) => setEdycja({ ...edycja, rola: e.target.value as Konto["rola"] })}>
                <option value="bok">BOK — odpowiada klientom</option><option value="admin">Administrator — też konta i n8n</option>
              </select></label>
            <label className="field"><span>{edycja.id ? "Nowe hasło (puste = bez zmiany)" : "Hasło startowe (min. 8 znaków)"}</span>
              <input className="input" type="password" autoComplete="new-password" value={edycja.haslo ?? ""} onChange={(e) => setEdycja({ ...edycja, haslo: e.target.value })} /></label>
            {edycja.id && edycja.id !== user.id && <label className="check"><input type="checkbox" checked={!!edycja.aktywny} onChange={(e) => setEdycja({ ...edycja, aktywny: e.target.checked })} /> konto aktywne</label>}
          </div>
          <div className="modal-foot">
            {edycja.id && <button className="btn danger" disabled={czeka} onClick={async () => {
              if (window.confirm(`Odłączyć aplikację Authenticator dla ${edycja.nazwa}? Przy następnym logowaniu zeskanuje nowy kod QR.`) && await wyslij("uzytkownik_reset_2fa", { id: edycja.id }, "Authenticator odłączony.")) setEdycja(null);
            }}>Odłącz Authenticator</button>}
            <span className="grow" />
            <button className="btn ghost" disabled={czeka} onClick={() => setEdycja(null)}>Anuluj</button>
            <button className="btn primary" disabled={czeka} onClick={async () => {
              if (await wyslij("uzytkownik_zapisz", { id: edycja.id, login: edycja.login, nazwa: edycja.nazwa, rola: edycja.rola, haslo: edycja.haslo ?? "", aktywny: edycja.aktywny }, "Zapisano konto.")) setEdycja(null);
            }}>Zapisz</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function N8n() {
  const toast = useToast();
  const [p, setP] = useState<Polaczenia | null>(null);
  const [url, setUrl] = useState("");
  const [nowy, setNowy] = useState<{ etykieta: string; wartosc: string; opis: string } | null>(null);
  const [czeka, setCzeka] = useState(false);
  const pobierz = useCallback(() => api<Polaczenia>("polaczenia").then((r) => { setP(r); setUrl(r.n8n_webhook_url); }, (e: Error) => toast("error", e.message)), [toast]);
  useEffect(() => { pobierz(); }, [pobierz]);
  const test = p?.ostatni_test ? JSON.parse(p.ostatni_test) as { czas: string; ok: boolean; opis: string } : null;
  const wykonaj = async (fn: () => Promise<void>) => { setCzeka(true); try { await fn(); } catch (e) { toast("error", (e as BladApi).message); } finally { setCzeka(false); pobierz(); } };
  if (!p) return <div className="card empty"><LoaderCircle className="spin" /></div>;
  return (<>
    <div className="card card-pad">
      <h3><Plug size={15} /> Stan</h3>
      <dl className="facts">
        <div><dt>n8n → panel</dt><dd>{p.ostatni_ingest ? <>ostatnia wiadomość {ileTemu(p.ostatni_ingest)} temu <span className="muted">({dataCzas(p.ostatni_ingest)})</span></> : "n8n jeszcze nic nie przysłał"}</dd></div>
        <div><dt>panel → n8n</dt><dd>{test ? <>{test.ok ? <span className="chip green"><CircleCheck /> działa</span> : <span className="chip red">błąd</span>} <span className="muted">test {dataCzas(test.czas)}{test.ok ? "" : ` — ${test.opis}`}</span></> : "jeszcze nie testowano"}</dd></div>
        <div><dt>Baza</dt><dd>{p.baza}</dd></div>
        <div><dt>Skrzynki nadawcze</dt><dd>{p.konta_nadawcze.join(", ")}</dd></div>
      </dl>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn" disabled={czeka} onClick={() => wykonaj(async () => { const r = await api<{ ok: boolean; opis: string }>("n8n_test", { body: {} }); toast(r.ok ? "ok" : "error", r.ok ? "n8n odpowiedział — połączenie działa." : r.opis); })}>
          {czeka ? <LoaderCircle size={15} className="spin" /> : <Plug size={15} />} Testuj połączenie z n8n</button>
      </div>
    </div>
    <div className="card card-pad">
      <h3><Plug size={15} /> Webhook n8n (panel → n8n)</h3>
      <p className="muted" style={{ marginTop: 0 }}>Production URL węzła „Webhook z panelu” w przepływie „BOK — wysyłka z panelu”.</p>
      <div className="copy-row"><input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://n8n.twojadomena.pl/webhook/bok-panel" />
        <button className="btn" disabled={czeka || url === p.n8n_webhook_url} onClick={() => wykonaj(async () => { await api("n8n_ustaw", { body: { webhook_url: url } }); toast("ok", "Zapisano adres."); })}>Zapisz</button></div>
      <div className="row" style={{ marginTop: 12 }}>
        <span className="muted">Sekret webhooka: {p.n8n_webhook_sekret ? "ustawiony" : "brak"}</span>
        <button className="btn small" disabled={czeka} onClick={() => window.confirm("Nowy sekret: stary przestanie działać, trzeba go podmienić w n8n. Kontynuować?") && wykonaj(async () => {
          const r = await api<{ sekret: string }>("n8n_ustaw", { body: { webhook_url: url, nowy_sekret: true } });
          setNowy({ etykieta: "Nowy sekret webhooka", wartosc: r.sekret, opis: "W n8n: poświadczenie „BOK panel — sekret webhooka” (Header Auth, Name: X-BOK-Panel-Secret) → Value." });
        })}>Nowy sekret</button>
      </div>
    </div>
    <div className="card card-pad">
      <h3><KeyRound size={15} /> Token dla n8n (n8n → panel)</h3>
      <p className="muted" style={{ marginTop: 0 }}>Adres, pod który n8n wysyła wiadomości:</p>
      <KopiujPole wartosc={p.adres_ingest} etykieta="Adres dla n8n" />
      <div className="row" style={{ marginTop: 12 }}>
        <span className="muted">Token: {p.n8n_token ? "ustawiony (widać go tylko przy tworzeniu)" : "brak"}</span>
        <button className="btn small" disabled={czeka} onClick={() => window.confirm("Nowy token: stary przestanie działać od razu i n8n nie dostarczy wiadomości, dopóki go nie podmienisz. Kontynuować?") && wykonaj(async () => {
          const r = await api<{ token: string }>("n8n_nowy_token", { body: {} });
          setNowy({ etykieta: "Nowy token dla n8n", wartosc: `Bearer ${r.token}`, opis: "W n8n: poświadczenie „BOK panel — token” (Header Auth, Name: Authorization) → Value. Wklej całość, razem z „Bearer ”." });
        })}>Nowy token</button>
      </div>
    </div>
    {nowy && (
      <Modal tytul={nowy.etykieta} onClose={() => setNowy(null)}>
        <div className="alert warn" style={{ marginBottom: 12 }}><TriangleAlert size={15} /><span>Widać go tylko teraz. {nowy.opis}</span></div>
        <KopiujPole wartosc={nowy.wartosc} />
        <div className="modal-foot"><button className="btn primary" onClick={() => setNowy(null)}>Wpisane w n8n</button></div>
      </Modal>
    )}
  </>);
}

// Import testowy: plik JSON z wiadomościami w formacie węzła „Dane dla panelu", przygotowany
// z arkusza. Wysyłka dla tych spraw jest zablokowana na serwerze — to prawdziwi klienci.
function ImportTestowy() {
  const toast = useToast();
  const [ile, setIle] = useState<number | null>(null);
  const [postep, setPostep] = useState<{ zrobione: number; razem: number } | null>(null);
  const [wynik, setWynik] = useState<Record<string, number> | null>(null);
  const [czeka, setCzeka] = useState(false);
  const stan = useCallback(() => api<{ rozmowy: number }>("import_stan").then((r) => setIle(r.rozmowy), () => {}), []);
  useEffect(() => { stan(); }, [stan]);
  const wczytaj = async (plik: File) => {
    let lista: unknown;
    try { lista = JSON.parse(await plik.text()); } catch { return toast("error", "To nie jest poprawny plik JSON."); }
    const wiadomosci = Array.isArray(lista) ? lista : (lista as { wiadomosci?: unknown[] })?.wiadomosci;
    if (!Array.isArray(wiadomosci) || !wiadomosci.length) return toast("error", "W pliku nie ma listy wiadomości.");
    setCzeka(true); setWynik(null);
    const suma: Record<string, number> = { nowe: 0, dopisane: 0, duplikaty: 0 };
    try {
      for (let i = 0; i < wiadomosci.length; i += 50) {
        setPostep({ zrobione: i, razem: wiadomosci.length });
        const r = await api<{ wyniki: Record<string, number>; rozmowy: number }>("import_testowy", { body: { wiadomosci: wiadomosci.slice(i, i + 50) } });
        for (const k of Object.keys(r.wyniki)) suma[k] = (suma[k] ?? 0) + r.wyniki[k];
        setIle(r.rozmowy);
      }
      setWynik(suma);
      toast("ok", `Zaimportowano ${wiadomosci.length} wiadomości.`);
    } catch (e) { toast("error", (e as BladApi).message); }
    finally { setCzeka(false); setPostep(null); }
  };
  const usun = async () => {
    if (!window.confirm("Usunąć wszystkie rozmowy z importu testowego? Prawdziwych spraw z n8n to nie rusza.")) return;
    setCzeka(true);
    try { const r = await api<{ usuniete: number }>("import_usun", { body: {} }); toast("ok", `Usunięto ${r.usuniete} rozmów z importu.`); setWynik(null); stan(); }
    catch (e) { toast("error", (e as BladApi).message); }
    finally { setCzeka(false); }
  };
  return (
    <div className="card card-pad">
      <h3><FlaskConical size={15} /> Import testowy z arkusza</h3>
      <div className="alert warn" style={{ marginBottom: 14 }}><TriangleAlert size={15} /><span>Sprawy z importu dostają znacznik <strong>TEST</strong> i <strong>nie da się z nich nic wysłać</strong> — to prawdziwe, stare wiadomości klientów. Szkice, notatki, przypisanie i zamykanie działają, więc można przećwiczyć pracę w panelu.</span></div>
      <dl className="facts"><div><dt>W panelu teraz</dt><dd>{ile === null ? "…" : `${ile} rozmów z importu`}</dd></div></dl>
      <div className="row" style={{ marginTop: 14 }}>
        <label className="btn primary" style={{ opacity: czeka ? .5 : 1, pointerEvents: czeka ? "none" : "auto" }}>
          {czeka ? <LoaderCircle size={15} className="spin" /> : <FlaskConical size={15} />} Wczytaj plik JSON
          <input type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) wczytaj(f); }} />
        </label>
        <button className="btn danger" disabled={czeka || !ile} onClick={usun}>Usuń import testowy</button>
      </div>
      {postep && <p className="muted" style={{ marginTop: 10 }}>Wysyłanie… {postep.zrobione} / {postep.razem}</p>}
      {wynik && <p className="muted" style={{ marginTop: 10 }}>Nowe rozmowy: {wynik.nowe}, dopisane wiadomości: {wynik.dopisane}, pominięte: {wynik.duplikaty}.</p>}
    </div>
  );
}
