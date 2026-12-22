import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Bot, Database, Download, KeyRound, Laptop, Link2, LogOut, MonitorSmartphone, Settings2, ShieldCheck, Smartphone, Trash2, UserRound } from "lucide-react";
import { api } from "./store";
import { IntegrationsPage } from "./WorkspacePages";
import { AiApiPage } from "./AiApiPage";
import "./settings.css";
type Device = {
    id: string;
    created: number;
    expires: number;
    agent: string;
    current: boolean;
};
type Session = {
    name: string;
    since: number;
    via: string;
    agent: string;
    devices: Device[];
};
type Tab = "konto" | "polaczenia" | "api" | "dane";
const tabs: {
    id: Tab;
    label: string;
    icon: typeof Settings2;
}[] = [
    { id: "konto", label: "Konto i urządzenia", icon: UserRound },
    { id: "polaczenia", label: "Połączenia", icon: Link2 },
    { id: "api", label: "API dla AI", icon: Bot },
    { id: "dane", label: "Nagrywanie i dane", icon: Database },
];
function deviceName(agent: string) {
    const system = /iPhone/.test(agent) ? "iPhone" : /iPad/.test(agent) ? "iPad" : /Android/.test(agent) ? "Android" : /Windows/.test(agent) ? "Windows" : /Mac OS X|Macintosh/.test(agent) ? "Mac" : /Linux/.test(agent) ? "Linux" : "Urządzenie";
    const browser = /Edg\//.test(agent) ? "Edge" : /OPR\//.test(agent) ? "Opera" : /Firefox\//.test(agent) ? "Firefox" : /Chrome\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "przeglądarka";
    return { label: `${system} · ${browser}`, mobile: /iPhone|Android|iPad/.test(agent) };
}
const when = (seconds: number) => seconds ? new Date(seconds * 1000).toLocaleString("pl-PL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "—";
const day = (seconds: number) => new Date(seconds * 1000).toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });
function Block({ icon: Icon, title, hint, action, children }: {
    icon: typeof Settings2;
    title: string;
    hint?: string;
    action?: ReactNode;
    children: ReactNode;
}) {
    return <section className="workspace-card set-block">
    <header><span className="set-block-icon"><Icon size={17}/></span><div><h3>{title}</h3>{hint && <p>{hint}</p>}</div>{action}</header>
    {children}
  </section>;
}
function AccountTab() {
    const local = import.meta.env.DEV;
    const [session, setSession] = useState<Session | null>(null);
    const [error, setError] = useState("");
    const load = useCallback(() => {
        if (local) {
            setSession({ name: "Dawid", since: Math.floor(Date.now() / 1000), via: "wersja lokalna (bez logowania)", agent: navigator.userAgent, devices: [] });
            return;
        }
        api<Session>("session").then(setSession).catch(() => setError("Nie udało się pobrać danych sesji."));
    }, [local]);
    useEffect(() => { queueMicrotask(load); }, [load]);
    const forget = (device: Device) => {
        if (!window.confirm(device.current ? "Zapomnieć to urządzenie? Przy następnym wejściu panel poprosi o hasło i kod." : `Zapomnieć ${deviceName(device.agent).label}? Tam trzeba będzie zalogować się od nowa.`))
            return;
        api("device_forget", "POST", { id: device.id }).then(load).catch(() => setError("Nie udało się usunąć urządzenia."));
    };
    const me = session ? deviceName(session.agent) : null;
    return <>
    <Block icon={UserRound} title="Kto jest zalogowany" action={!local && <button className="secondary-button" onClick={() => window.dispatchEvent(new Event("dos-os:logout"))}><LogOut size={14}/>Wyloguj</button>}>
      {session ? <div className="set-account">
        <span className="set-avatar">{session.name.slice(0, 1).toUpperCase()}</span>
        <div><strong>{session.name}</strong><small>Właściciel panelu · pełny dostęp</small></div>
        <dl>
          <div><dt>Zalogowany od</dt><dd>{when(session.since)}</dd></div>
          <div><dt>Sposób logowania</dt><dd>{session.via || "—"}</dd></div>
          <div><dt>To urządzenie</dt><dd>{me?.label}</dd></div>
        </dl>
      </div> : <p className="module-help">{error || "Wczytuję…"}</p>}
    </Block>
    <Block icon={MonitorSmartphone} title="Zapamiętane urządzenia" hint="Urządzenia, na których zaznaczono „Zapamiętaj to urządzenie”. Wchodzą bez kodu przez 30 dni.">
      {session && (session.devices.length ? <ul className="set-devices">{session.devices.map((device) => {
                const info = deviceName(device.agent);
                const Icon = info.mobile ? Smartphone : Laptop;
                return <li key={device.id} className={device.current ? "is-current" : ""}>
          <span className="set-device-icon"><Icon size={18}/></span>
          <div><strong>{info.label}{device.current && <em>to urządzenie</em>}</strong><small>dodane {when(device.created)} · ważne do {day(device.expires)}</small></div>
          <button className="icon-button" onClick={() => forget(device)} aria-label={`Zapomnij ${info.label}`} title="Zapomnij urządzenie"><Trash2 size={15}/></button>
        </li>;
            })}</ul> : <p className="module-help">{local ? "W wersji lokalnej nie ma logowania ani zapamiętanych urządzeń." : "Brak zapamiętanych urządzeń — każde wejście wymaga hasła i kodu."}</p>)}
    </Block>
    <Block icon={KeyRound} title="Bezpieczeństwo" hint="Jak chroniony jest panel.">
      <ul className="set-facts">
        <li><ShieldCheck size={15}/>Logowanie hasłem i kodem z aplikacji w telefonie (2FA).</li>
        <li><ShieldCheck size={15}/>Po 5 błędnych próbach logowanie blokuje się na 15 minut.</li>
        <li><ShieldCheck size={15}/>Zmiana hasła albo kodu w konfiguracji serwera wylogowuje wszystkie zapamiętane urządzenia.</li>
      </ul>
    </Block>
  </>;
}
function DataTab({ recording, onRecordingChange }: {
    recording: boolean;
    onRecordingChange: (value: boolean) => void;
}) {
    const [exporting, setExporting] = useState(false);
    const exportData = async () => { setExporting(true); try {
        const data = await api<Record<string, unknown>>("export");
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `dos-os-kopia-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        URL.revokeObjectURL(link.href);
    }
    finally {
        setExporting(false);
    } };
    return <>
    <section className={`recording-panel ${recording ? "is-on" : ""}`}><div><ShieldCheck size={24}/><span><strong>Tryb nagrywania</strong><small>Oddzielne dane pokazowe, bez sekcji firmowej i modułów prywatnych. Skrót: Ctrl Shift M.</small></span></div><button className={recording ? "warning-button" : "primary-button"} onClick={() => onRecordingChange(!recording)}>{recording ? "Wyłącz tryb" : "Włącz bezpieczny tryb"}</button></section>
    <Block icon={Download} title="Kopia danych" hint="Wszystkie zapisane rekordy panelu w jednym pliku JSON — przechowaj go poza serwerem." action={<button className="secondary-button" onClick={() => void exportData()} disabled={exporting}>{exporting ? "Przygotowuję…" : "Pobierz kopię"}</button>}>
      <p className="module-help">Dane leżą na serwerze osobno od kodu, więc aktualizacja panelu niczego nie nadpisuje.</p>
    </Block>
    <div className="set-version"><strong>DOS OS 2.1</strong><span>dane i kod rozdzielone</span></div>
  </>;
}
export default function SettingsPage({ recording, onRecordingChange }: {
    recording: boolean;
    onRecordingChange: (value: boolean) => void;
}) {
    const [tab, setTab] = useState<Tab>("konto");
    return <div className="page workspace-page settings-page">
    <div className="workspace-header"><div className="workspace-icon"><Settings2 size={23}/></div><div><h2>Ustawienia</h2><p>Konto, urządzenia, połączenia i dane panelu.</p></div></div>
    <nav className="set-tabs">{tabs.map((item) => { const Icon = item.icon; return <button key={item.id} className={tab === item.id ? "selected" : ""} onClick={() => setTab(item.id)}><Icon size={15}/>{item.label}</button>; })}</nav>
    <div className={`set-body is-${tab}`}>
      {tab === "konto" && <AccountTab />}
      {tab === "polaczenia" && <IntegrationsPage />}
      {tab === "api" && <AiApiPage />}
      {tab === "dane" && <DataTab recording={recording} onRecordingChange={onRecordingChange}/>}
    </div>
  </div>;
}
