import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Check, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { api, setCsrfToken } from "./store";
type AuthStatus = {
    authenticated: boolean;
    pending: boolean;
    csrf: string;
    configured: boolean;
};
export default function AuthGate({ children }: {
    children: ReactNode;
}) {
    const [state, setState] = useState<"loading" | "password" | "totp" | "ready" | "error">(import.meta.env.DEV ? "ready" : "loading");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        if (import.meta.env.DEV)
            return;
        api<AuthStatus>("status").then((result) => {
            setCsrfToken(result.csrf);
            setState(!result.configured ? "error" : result.authenticated ? "ready" : result.pending ? "totp" : "password");
            if (!result.configured)
                setError("Brak konfiguracji serwera. Panel jest zablokowany do czasu uruchomienia logowania.");
        }).catch(() => { setState("error"); setError("Nie można sprawdzić zabezpieczenia panelu. Dostęp został zablokowany."); });
    }, []);
    useEffect(() => {
        if (state !== "ready" || import.meta.env.DEV)
            return;
        const check = () => api<AuthStatus>("status").then((result) => { setCsrfToken(result.csrf); if (!result.authenticated)
            setState("password"); }).catch(() => setState("error"));
        const timer = window.setInterval(check, 60000);
        return () => window.clearInterval(timer);
    }, [state]);
    useEffect(() => {
        if (import.meta.env.DEV)
            return;
        const logout = () => api("logout", "POST", {}).catch(() => undefined).then(() => api<AuthStatus>("status")).then((result) => { setCsrfToken(result.csrf); setState("password"); setError(""); }).catch(() => { setState("error"); setError("Nie można potwierdzić wylogowania. Odśwież stronę."); });
        window.addEventListener("dos-os:logout", logout);
        return () => window.removeEventListener("dos-os:logout", logout);
    }, []);
    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        const form = new FormData(event.currentTarget);
        try {
            if (state === "password") {
                const result = await api<{
                    pending: boolean;
                    csrf: string;
                }>("login", "POST", { password: String(form.get("password") || "") });
                setCsrfToken(result.csrf);
                setState("totp");
            }
            else {
                const result = await api<{
                    authenticated: boolean;
                    csrf: string;
                }>("verify", "POST", { code: String(form.get("code") || "").replaceAll(" ", ""), remember: form.get("remember") === "on" });
                setCsrfToken(result.csrf);
                setState("ready");
            }
        }
        catch (failure) {
            setError(failure instanceof Error ? failure.message : "Nie udało się zalogować.");
        }
        finally {
            setBusy(false);
        }
    };
    if (state === "ready")
        return <>{children}</>;
    return <div className="auth-screen"><div className="auth-card"><div className="auth-brand"><span><Sparkles size={26}/></span><div><strong>DOS OS</strong><small>prywatny panel</small></div></div>{state === "loading" ? <p>Sprawdzam dostęp…</p> : state === "error" ? <><ShieldCheck size={36}/><h1>Panel zablokowany</h1><p>{error}</p></> : <><div className="auth-lock"><LockKeyhole size={25}/></div><h1>{state === "password" ? "Witaj, Dawid" : "Potwierdź kod z aplikacji"}</h1><p>{state === "password" ? "Wpisz hasło, aby przejść do drugiego kroku." : "Otwórz aplikację Authenticator i wpisz sześciocyfrowy kod."}</p><form key={state} onSubmit={submit}><label>{state === "password" ? "Hasło" : "Kod jednorazowy"}<input name={state === "password" ? "password" : "code"} type={state === "password" ? "password" : "text"} inputMode={state === "password" ? undefined : "numeric"} autoComplete={state === "password" ? "current-password" : "one-time-code"} maxLength={state === "password" ? undefined : 6} autoFocus required/></label>{state === "totp" && <label className="auth-remember"><input name="remember" type="checkbox"/><span>Zaufaj temu urządzeniu przez 30 dni<small>Nie zaznaczaj na cudzym lub wspólnym komputerze. Wylogowanie usuwa zaufanie.</small></span></label>}{error && <div className="auth-error">{error}</div>}<button type="submit" disabled={busy} className="primary-button wide"><Check size={16}/>{busy ? "Sprawdzam…" : state === "password" ? "Dalej" : "Zaloguj"}</button></form><small>Połączenie musi być szyfrowane HTTPS.</small></>}</div></div>;
}
