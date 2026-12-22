import { useState, type FormEvent } from "react";
import { LoaderCircle, ShieldCheck, TriangleAlert } from "lucide-react";
import { api, BladApi, type Uzytkownik } from "./api";
import { KodQr } from "./wspolne";

type Etap = { stage: "login" } | { stage: "totp" } | { stage: "enroll"; secret: string; uri: string };

export function Marka({ podpis = "Biuro obsługi klienta" }: { podpis?: string }) {
  return (
    <div className="auth-brand">
      <img className="brand-mark" src="/favicon.svg?v=2" alt="" />
      <div><strong>BOK · Twoja Firma</strong><small>{podpis}</small></div>
    </div>
  );
}

export function Logowanie({ start, onZalogowany }: { start: "login" | "totp"; onZalogowany: (u: Uzytkownik) => void }) {
  const [etap, setEtap] = useState<Etap>({ stage: start });
  const [login, setLogin] = useState("");
  const [haslo, setHaslo] = useState("");
  const [kod, setKod] = useState("");
  const [zaufaj, setZaufaj] = useState(true);
  const [blad, setBlad] = useState("");
  const [czeka, setCzeka] = useState(false);

  const wyslij = async (e: FormEvent) => {
    e.preventDefault();
    setBlad(""); setCzeka(true);
    try {
      if (etap.stage === "login") {
        const r = await api<{ stage: "ok" | "totp" | "enroll"; secret?: string; uri?: string; user?: Uzytkownik }>("login", { body: { login, password: haslo } });
        // Gdy Authenticator jest wyłączony na serwerze, samo hasło od razu loguje.
        if (r.stage === "ok" && r.user) { onZalogowany(r.user); return; }
        setHaslo("");
        setEtap(r.stage === "enroll" ? { stage: "enroll", secret: r.secret!, uri: r.uri! } : { stage: "totp" });
      } else {
        const r = await api<{ user: Uzytkownik }>("verify", { body: { code: kod, remember: zaufaj } });
        onZalogowany(r.user);
      }
    } catch (err) {
      const b = err as BladApi;
      if (b.code === 401 && /ponownie/.test(b.message)) setEtap({ stage: "login" });
      setBlad(b.message);
      setKod("");
    } finally { setCzeka(false); }
  };

  return (
    <div className="auth">
      <div className="card auth-card">
        <Marka />
        <form onSubmit={wyslij}>
          {etap.stage === "login" && (<>
            <div><h2>Zaloguj się</h2><p>Login i hasło, potem kod z aplikacji Authenticator.</p></div>
            <label className="field"><span>Login</span>
              <input className="input" autoComplete="username" autoCapitalize="none" value={login} onChange={(e) => setLogin(e.target.value)} required autoFocus />
            </label>
            <label className="field"><span>Hasło</span>
              <input className="input" type="password" autoComplete="current-password" value={haslo} onChange={(e) => setHaslo(e.target.value)} required />
            </label>
          </>)}
          {etap.stage === "enroll" && (<>
            <div><h2>Podłącz aplikację Authenticator</h2><p>Pierwsze logowanie. Zeskanuj kod telefonem (Google Authenticator, Microsoft Authenticator albo 1Password), a potem wpisz 6 cyfr, które pokaże aplikacja.</p></div>
            <KodQr tekst={etap.uri} />
            <div className="field"><span>Nie da się zeskanować? Wpisz klucz ręcznie (typ: czasowy)</span><div className="secret mono">{etap.secret.replace(/(.{4})/g, "$1 ").trim()}</div></div>
          </>)}
          {etap.stage !== "login" && (<>
            {etap.stage === "totp" && <div><h2>Kod z aplikacji</h2><p>Otwórz aplikację Authenticator i wpisz 6 cyfr dla „BOK Twoja Firma”.</p></div>}
            <label className="field"><span>Kod</span>
              <input className="input code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={kod}
                onChange={(e) => setKod(e.target.value.replace(/\D/g, "").slice(0, 6))} required autoFocus />
            </label>
            <label className="check"><input type="checkbox" checked={zaufaj} onChange={(e) => setZaufaj(e.target.checked)} /> Zaufaj temu urządzeniu przez 30 dni</label>
          </>)}
          {blad && <div className="alert error"><TriangleAlert size={16} /><span>{blad}</span></div>}
          <button className="btn primary" disabled={czeka}>
            {czeka ? <LoaderCircle size={16} className="spin" /> : etap.stage === "login" ? null : <ShieldCheck size={16} />}
            {etap.stage === "login" ? "Dalej" : "Zaloguj"}
          </button>
          {etap.stage !== "login" && <button type="button" className="btn ghost" onClick={() => { setEtap({ stage: "login" }); setBlad(""); }}>Wróć do hasła</button>}
        </form>
      </div>
    </div>
  );
}
