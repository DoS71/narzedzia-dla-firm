import { useState } from "react";
import { Bot, Braces, Check, Copy, KeyRound, Lock, Plug, ScrollText, ShieldCheck } from "lucide-react";
import { Header } from "./WorkspacePages";
const steps = [
    { icon: KeyRound, title: "Klucz dla AI", text: "Generujesz klucz dla konkretnego AI, np. „Claude — tylko odczyt”. Na serwerze zapisuje się tylko jego skrót, jak przy haśle." },
    { icon: Lock, title: "Zakres dostępu", text: "Każdy klucz widzi tylko wybrane zakładki: Budżet, Cele, Kalendarz… Bez prywatnych notatek. Ma datę ważności i przycisk „Odbierz dostęp”." },
    { icon: Braces, title: "API tylko do odczytu", text: "AI pyta panel przez HTTPS i dostaje czytelny JSON, np. „budżet miesiąca: wydatki, wpływy, cele”. Limit zapytań na minutę." },
    { icon: ScrollText, title: "Dziennik dostępu", text: "Każde zapytanie zapisuje się: który klucz, kiedy i co czytał. Widać to tutaj, w panelu." },
    { icon: Plug, title: "Connector do Claude", text: "Panel jako connector (MCP): Claude dostaje narzędzia typu „pokaż budżet”, „godziny w Firma” i odpowiada na pytania o Twoje dane." },
];
const demoKeys = [
    { name: "Claude — tylko odczyt", scopes: ["Budżet", "Cele", "Godziny pracy"], expires: "31.12.2026", last: "dziś, 10:42" },
    { name: "n8n — raport tygodniowy", scopes: ["Praca dorywcza", "Budżet"], expires: "30.06.2027", last: "wczoraj, 21:00" },
];
const demoLog = [
    { time: "10:42", key: "Claude", what: "GET /budzet?miesiac=2026-10", ok: true },
    { time: "10:41", key: "Claude", what: "GET /cele", ok: true },
    { time: "09:15", key: "nieznany klucz", what: "GET /notatki", ok: false },
];
const request = `GET https://panel.twoja-domena.pl/api/ai/budzet?miesiac=2026-10
Authorization: Bearer ai_live_••••••••••••3f9c`;
const response = `{
  "miesiac": "2026-10",
  "wydatki_biezace": 612.40,
  "tankowanie": 704.10,
  "wplywy": 3180.00,
  "cele": [
    { "nazwa": "Wakacje", "odlozone": 900, "cel": 2000 }
  ]
}`;
export function AiApiPage() {
    const [copied, setCopied] = useState<string | null>(null);
    const copy = async (id: string, text: string) => { try {
        await navigator.clipboard.writeText(text);
        setCopied(id);
        setTimeout(() => setCopied(null), 1500);
    }
    catch { } };
    return <div className="page workspace-page ai-api">
    <Header icon={Bot} title="API dla AI" subtitle="Bezpieczny dostęp dla AI do danych z panelu — tylko odczyt, własne klucze i pełny dziennik."/>
    <div className="ai-hero workspace-card">
      <div className="ai-hero-text"><span className="ai-badge">Wkrótce · makieta</span><h2>Zapytaj AI o swój panel</h2><p>„Ile wydałem w październiku na paliwo?”, „Ile godzin przepracowałem w tym miesiącu?”, „Ile brakuje do celu na wakacje?” — AI czyta dane z panelu i odpowiada. Bez kopiowania i wklejania.</p></div>
      <div className="ai-chat">
        <div className="ai-msg me">Ile brakuje mi do celu na wakacje?</div>
        <div className="ai-msg bot"><Bot size={14}/>Masz odłożone <b>900 zł z 2000 zł</b> — brakuje <b>1100 zł</b>. Przy obecnym tempie to ok. 3 tygodnie.</div>
        <small>Przykład — dane wymyślone</small>
      </div>
    </div>

    <h3 className="ai-section-title">Jak to będzie działać</h3>
    <div className="ai-steps">{steps.map((step, index) => { const Icon = step.icon; return <article key={step.title} className="workspace-card ai-step"><span className="ai-step-num">{index + 1}</span><span className="ai-step-icon"><Icon size={18}/></span><h4>{step.title}</h4><p>{step.text}</p></article>; })}</div>

    <div className="ai-grid">
      <section className="workspace-card ai-panel">
        <div className="workspace-toolbar"><h3><KeyRound size={15}/>Klucze dostępu</h3><button className="primary-button compact-button" disabled title="Wkrótce">Nowy klucz</button></div>
        <ul className="ai-keys">{demoKeys.map((key) => <li key={key.name}><div><strong>{key.name}</strong><small>ważny do {key.expires} · ostatnio {key.last}</small><span className="ai-scopes">{key.scopes.map((scope) => <i key={scope}>{scope}</i>)}</span></div><button className="secondary-button compact-button" disabled>Odbierz</button></li>)}</ul>
      </section>
      <section className="workspace-card ai-panel">
        <div className="workspace-toolbar"><h3><ScrollText size={15}/>Dziennik dostępu</h3><span className="tiny-note">ostatnie zapytania</span></div>
        <ul className="ai-log">{demoLog.map((row) => <li key={row.time + row.what}><span>{row.time}</span><strong>{row.key}</strong><code>{row.what}</code><b className={row.ok ? "positive" : "negative"}>{row.ok ? "OK" : "odmowa"}</b></li>)}</ul>
      </section>
    </div>

    <div className="ai-grid">
      {[["zapytanie", "Zapytanie AI", request], ["odpowiedz", "Odpowiedź panelu (JSON)", response]].map(([id, title, text]) => <section key={id} className="workspace-card ai-code">
        <div className="workspace-toolbar"><h3>{title}</h3><button className="icon-button" onClick={() => copy(id, text)} aria-label="Kopiuj">{copied === id ? <Check size={14}/> : <Copy size={14}/>}</button></div>
        <pre>{text}</pre>
      </section>)}
    </div>
    <p className="module-help"><ShieldCheck size={14}/>Na start tylko odczyt. Zapis przez AI (np. „dopisz wydatek”) będzie osobnym uprawnieniem z możliwością cofnięcia zmian.</p>
  </div>;
}
