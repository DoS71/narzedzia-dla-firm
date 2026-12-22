import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CircleCheck, LoaderCircle, RefreshCw, TriangleAlert, X } from "lucide-react";
import { api, BladApi } from "./api";
import { KopiujPole } from "./wspolne";
import { Marka } from "./Logowanie";

type Stan = { katalog_ok: boolean; kod: string; plik_ok: boolean; php: string; php_ok: boolean; pdo_mysql: boolean; curl: boolean; mbstring: boolean; https: boolean };
type Wynik = { n8n_token: string; n8n_webhook_secret: string; adres_ingest: string };

const Test = ({ ok, children }: { ok: boolean; children: string }) => (
  <span>{ok ? <CircleCheck size={15} className="ok-ic" /> : <X size={15} className="no-ic" />}{children}</span>
);

// Jednorazowa instalacja — widoczna tylko wtedy, gdy na serwerze nie ma jeszcze konfiguracji.
export function Instalacja() {
  const [stan, setStan] = useState<Stan | null>(null);
  const [f, setF] = useState({ db_host: "localhost", db_name: "", db_user: "", db_pass: "", n8n_webhook_url: "https://n8n.twojadomena.pl/webhook/bok-panel",
    admin_login: "admin", admin_nazwa: "Administrator", admin_haslo: "", bok_login: "bok", bok_nazwa: "Obsługa klienta", bok_haslo: "" });
  const [blad, setBlad] = useState("");
  const [czeka, setCzeka] = useState(false);
  const [wynik, setWynik] = useState<Wynik | null>(null);
  const odswiez = useCallback(() => { api<Stan>("instalacja_stan").then(setStan, (e: BladApi) => setBlad(e.message)); }, []);
  useEffect(odswiez, [odswiez]);
  const pole = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });

  const instaluj = async (e: FormEvent) => {
    e.preventDefault(); setBlad(""); setCzeka(true);
    try { setWynik(await api<Wynik>("instaluj", { body: f })); }
    catch (err) { setBlad((err as BladApi).message); odswiez(); }
    finally { setCzeka(false); }
  };

  if (wynik) return (
    <div className="auth"><div className="card auth-card wide">
      <Marka podpis="Instalacja zakończona" />
      <div className="steps">
        <div className="alert ok"><CircleCheck size={16} /><span><strong>Panel zainstalowany.</strong> Te dwa klucze widać tylko teraz — wpisz je w n8n, zanim zamkniesz stronę.</span></div>
        <div className="step"><h4><b>1</b>n8n → panel (poświadczenie „BOK panel — token”)</h4>
          <p className="muted">W n8n: Credentials → New → Header Auth. Name: <span className="mono">Authorization</span>, Value: <span className="mono">Bearer</span> + spacja + token:</p>
          <KopiujPole wartosc={`Bearer ${wynik.n8n_token}`} etykieta="Token n8n" />
          <p className="muted">Adres, pod który n8n wysyła wiadomości: <span className="mono">{wynik.adres_ingest}</span></p>
        </div>
        <div className="step"><h4><b>2</b>panel → n8n (poświadczenie „BOK panel — sekret webhooka”)</h4>
          <p className="muted">W n8n: Credentials → New → Header Auth. Name: <span className="mono">X-BOK-Panel-Secret</span>, Value:</p>
          <KopiujPole wartosc={wynik.n8n_webhook_secret} etykieta="Sekret webhooka" />
        </div>
        <button className="btn primary" onClick={() => window.location.reload()}>Przejdź do logowania</button>
      </div>
    </div></div>
  );

  return (
    <div className="auth"><div className="card auth-card wide">
      <Marka podpis="Instalacja panelu" />
      <form onSubmit={instaluj} className="steps">
        <div className="step"><h4><b>1</b>Serwer</h4>
          {!stan ? <LoaderCircle size={16} className="spin" /> : <div className="checks">
            <Test ok={stan.php_ok}>{`PHP ${stan.php} (wymagane 8.1+)`}</Test>
            <Test ok={stan.pdo_mysql}>Rozszerzenie pdo_mysql</Test>
            <Test ok={stan.curl}>Rozszerzenie cURL (połączenie z n8n)</Test>
            <Test ok={stan.mbstring}>Rozszerzenie mbstring</Test>
            <Test ok={stan.https}>Połączenie HTTPS</Test>
            <Test ok={stan.katalog_ok}>Katalog danych .bok-private</Test>
          </div>}
          <p className="muted" style={{ marginTop: 10 }}>Sprawdź też w przeglądarce adres <span className="mono">/.bok-private/probe.txt</span> — musi pokazać błąd 403 albo 404, nigdy tekst.</p>
        </div>
        <div className="step"><h4><b>2</b>Potwierdź dostęp do serwera</h4>
          <p className="muted">W DirectAdmin → Menedżer plików, w katalogu strony otwórz folder <span className="mono">.bok-private</span> i utwórz plik <span className="mono">instalacja.txt</span> z dokładnie tym tekstem:</p>
          {stan && <KopiujPole wartosc={stan.kod} etykieta="Kod instalacji" />}
          <div className="row" style={{ marginTop: 10 }}>
            {stan?.plik_ok ? <span className="chip green"><CircleCheck /> plik znaleziony</span> : <span className="chip yellow">pliku jeszcze nie ma</span>}
            <button type="button" className="btn small" onClick={odswiez}><RefreshCw size={13} /> Sprawdź</button>
          </div>
        </div>
        <div className="step"><h4><b>3</b>Baza MySQL (z panelu Hostido)</h4>
          <div className="grid-2">
            <label className="field"><span>Serwer bazy</span><input className="input" {...pole("db_host")} required /></label>
            <label className="field"><span>Nazwa bazy</span><input className="input" {...pole("db_name")} required /></label>
            <label className="field"><span>Użytkownik bazy</span><input className="input" {...pole("db_user")} required autoComplete="off" /></label>
            <label className="field"><span>Hasło bazy</span><input className="input" type="password" {...pole("db_pass")} autoComplete="new-password" /></label>
          </div>
        </div>
        <div className="step"><h4><b>4</b>n8n</h4>
          <label className="field"><span>Adres webhooka „BOK — wysyłka z panelu” (Production URL)</span><input className="input" {...pole("n8n_webhook_url")} /></label>
        </div>
        <div className="step"><h4><b>5</b>Konta</h4>
          <div className="grid-2">
            <label className="field"><span>Admin — login</span><input className="input" {...pole("admin_login")} required /></label>
            <label className="field"><span>Admin — imię</span><input className="input" {...pole("admin_nazwa")} required /></label>
            <label className="field"><span>Admin — hasło (min. 8 znaków)</span><input className="input" type="password" minLength={8} {...pole("admin_haslo")} required autoComplete="new-password" /></label>
            <span />
            <label className="field"><span>BOK — login (puste = bez drugiego konta)</span><input className="input" {...pole("bok_login")} /></label>
            <label className="field"><span>BOK — imię</span><input className="input" {...pole("bok_nazwa")} /></label>
            <label className="field"><span>BOK — hasło startowe</span><input className="input" type="password" {...pole("bok_haslo")} autoComplete="new-password" /></label>
          </div>
          <p className="muted" style={{ marginTop: 10 }}>Aplikację Authenticator każda osoba podłącza sama przy pierwszym logowaniu (kod QR na ekranie).</p>
        </div>
        {blad && <div className="alert error"><TriangleAlert size={16} /><span>{blad}</span></div>}
        <button className="btn primary" disabled={czeka || !stan?.plik_ok}>{czeka && <LoaderCircle size={16} className="spin" />}Zainstaluj panel</button>
      </form>
    </div></div>
  );
}
