import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, Check, ChevronDown, ChevronRight, Copy, Download, ExternalLink, FileText, Plus, Trash2 } from "lucide-react";
import { getCsrfToken, isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
import { useYouTubeData, youtubeVideoId, type YtWindow } from "./youtubeData";
import "./nju.css";
export const mediaUrl = (path: string, download = false) => (import.meta.env.DEV
    ? `/nju-dev/${path}`
    : `/api/index.php?${new URLSearchParams({ action: "nju_media", f: path, ...(download ? { pobierz: "1" } : {}) }).toString()}`);
export type Film = {
    id: string;
    odcinek: number;
    jezyk: string;
    tytul: string;
    opis: string;
    tagi: string[];
    status: string;
    data_publikacji: string;
    link_yt: string;
    dlugosc?: string;
    ekran_koncowy_od?: string;
    playlista?: string;
    kategoria?: string;
    plik_sciezka?: string;
    miniatura_sciezka?: string;
    scenariusz_sciezka?: string;
    karta_sciezka?: string;
    ustawienia?: string[];
    ctr7?: string;
    ctr28?: string;
    wniosek?: string;
};
export type Rolka = {
    id: string;
    odcinek: string;
    numer: string;
    jezyk: string;
    tytul: string;
    opis: string;
    tagi: string[];
    status: string;
    data_publikacji: string;
    link_yt: string;
    dlugosc_s?: number;
    powiazany_film?: string;
    plik_sciezka?: string;
    miniatura_sciezka?: string;
};
type Tajemnica = {
    id: string;
    pytanie: string;
    zasiane: number | null;
    odpowiedz: number | null;
    status: string;
    notatka?: string;
};
type Kanal = {
    nazwa_en: string;
    nazwa_pl: string;
    uchwyt: string;
    serial: string;
    rytm: string;
    cel_monetyzacji: string;
    playlisty: Record<string, string>;
    grafiki: Record<string, string>;
};
type Wiedza = {
    serial: Record<string, string | number>;
    swiat: {
        fakt: string;
        zrodlo: string;
    }[];
    postacie: {
        kto: string;
        opis: string;
        karta?: string;
        zrodlo: string;
    }[];
    tlo_sezonu_tajne: {
        uwaga: string;
        wybrane: string;
        otwarte: string[];
        pomysly_na_pozniej: string[];
    };
    tajemnice: Omit<Tajemnica, "id">[];
    zasady_dawida: string[];
    glosy_i_narzedzia: string[];
    referencje: {
        kanal: string;
        notatka: string;
    }[];
    youtube: {
        monetyzacja: string;
        zrodla: string[];
        kanaly: Record<string, string>;
    };
    plan_odcinka_3?: string;
};
type Paczka = {
    kanal: Kanal;
    odcinki: {
        id: string;
        numer: number;
        karta_sciezka?: string;
        wersje: Omit<Film, "id" | "odcinek">[];
    }[];
    rolki: Rolka[];
};
type Dopisek = {
    id: string;
    sekcja: string;
    tekst: string;
};
type Koszt = {
    id: string;
    miesiac: string;
    narzedzia: Record<string, number>;
    przychod?: number;
};
const filmStatuses = ["pomysł", "scenariusz", "głos", "kadry", "montaż", "gotowy", "zaplanowany", "opublikowany"];
const rolkaStatuses = ["pomysł", "gotowa", "zaplanowana", "opublikowana"];
const mysteryStatuses = ["otwarta", "częściowo", "odkryta"];
const stages = ["Szkielet i pytania", "Odpowiedzi Dawida", "Karta odcinka", "Scenariusz EN", "Tłumaczenie PL", "Głos EN i PL", "Kadry (prompty do Gemini)", "Montaż EN i PL", "Miniatury", "Rolki", "Teksty (tytuły, opisy, tagi)", "Wgranie"];
const tools = ["ElevenLabs", "Gemini", "Higgsfield", "Inne"];
const slug = (text: string) => text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const plDate = (date: string) => (date ? new Date(`${date}T12:00:00`).toLocaleDateString("pl-PL", { weekday: "short", day: "numeric", month: "short" }) : "bez daty");
const money = (value: number) => value.toLocaleString("pl-PL", { style: "currency", currency: "PLN" });
function useJson<T>(path: string): {
    data: T | null;
    error: string;
} {
    const [state, setState] = useState<{
        data: T | null;
        error: string;
    }>({ data: null, error: "" });
    useEffect(() => {
        let alive = true;
        fetch(mediaUrl(path), { credentials: "same-origin" }).then(async (response) => { if (!response.ok)
            throw new Error(response.status === 404 ? "Materiałów nie ma jeszcze na serwerze — trzeba uruchomić wgrywanie (workflow „Not Just Us”)." : `Błąd serwera: ${response.status}`); return response.json() as Promise<T>; })
            .then((data) => alive && setState({ data, error: "" })).catch((reason) => alive && setState({ data: null, error: reason instanceof Error ? reason.message : "Nie udało się wczytać danych." }));
        return () => { alive = false; };
    }, [path]);
    return state;
}
function useText(path?: string, open = true) {
    const [text, setText] = useState<string | null>(null);
    useEffect(() => {
        if (!path || !open || text !== null)
            return;
        fetch(mediaUrl(path), { credentials: "same-origin" }).then((response) => (response.ok ? response.text() : Promise.reject())).then(setText).catch(() => setText("Nie udało się wczytać tekstu."));
    }, [path, open, text]);
    return text;
}
export function useNjuData() {
    const paczka = useJson<Paczka>("dane/dane_kanalu_not_just_us.json");
    const wiedza = useJson<Wiedza>("dane/wiedza_kanalu.json");
    const [films, setFilms, filmsReady] = useStoredState<Film[]>("seria:filmy", []);
    const [rolki, setRolki, rolkiReady] = useStoredState<Rolka[]>("seria:rolki", []);
    const [mysteries, setMysteries, mysteriesReady] = useStoredState<Tajemnica[]>("seria:tajemnice", []);
    const filmBatches = useMemo<ImportBatch<Film>[]>(() => (paczka.data ? [{ id: "notjustus-2026-11-19", entries: paczka.data.odcinki.flatMap((odcinek) => odcinek.wersje.map((wersja) => ({ ...wersja, id: `${odcinek.id}-${wersja.jezyk.toLowerCase()}`, odcinek: odcinek.numer, karta_sciezka: odcinek.karta_sciezka }))) }] : []), [paczka.data]);
    const rolkaBatches = useMemo<ImportBatch<Rolka>[]>(() => (paczka.data ? [{ id: "notjustus-2026-11-19", entries: paczka.data.rolki }] : []), [paczka.data]);
    const mysteryBatches = useMemo<ImportBatch<Tajemnica>[]>(() => (wiedza.data ? [{ id: "notjustus-wiedza-2026-11-20", entries: wiedza.data.tajemnice.map((item) => ({ ...item, id: `tajemnica-${slug(item.pytanie)}` })) }] : []), [wiedza.data]);
    useImports("seria:filmy", filmBatches, films, setFilms, filmsReady);
    useImports("seria:rolki", rolkaBatches, rolki, setRolki, rolkiReady);
    useImports("seria:tajemnice", mysteryBatches, mysteries, setMysteries, mysteriesReady);
    return { kanal: paczka.data?.kanal ?? null, wiedza: wiedza.data, error: paczka.error || wiedza.error, films, setFilms, rolki, setRolki, mysteries, setMysteries };
}
type Nju = ReturnType<typeof useNjuData>;
function CopyButton({ text, label = "Kopiuj" }: {
    text: string;
    label?: string;
}) {
    const [done, setDone] = useState(false);
    return <button type="button" className={`nju-copy ${done ? "is-done" : ""}`} disabled={!text} onClick={() => { void navigator.clipboard.writeText(text).then(() => { setDone(true); window.setTimeout(() => setDone(false), 1500); }); }}>
    {done ? <Check size={15}/> : <Copy size={15}/>}{done ? "Skopiowano" : label}</button>;
}
const DownloadLink = ({ path, label = "Pobierz" }: {
    path?: string;
    label?: string;
}) => (path ? <a className="nju-copy" href={mediaUrl(path, true)} download><Download size={15}/>{label}</a> : null);
function TextPreview({ path, label }: {
    path?: string;
    label: string;
}) {
    const [open, setOpen] = useState(false);
    const text = useText(path, open);
    if (!path)
        return null;
    return <div className="nju-text"><button type="button" className="mini-link strong" onClick={() => setOpen(!open)}><FileText size={12}/>{label}<ChevronDown size={12} className={open ? "is-open" : ""}/></button>
    {open && <pre>{text ?? "Wczytuję…"}</pre>}</div>;
}
const Field = ({ label, children, copy }: {
    label: string;
    children: ReactNode;
    copy?: string;
}) => <div className="nju-field"><div className="nju-field-head"><small>{label}</small>{copy !== undefined && <CopyButton text={copy}/>}</div>{children}</div>;
const Empty = ({ error }: {
    error: string;
}) => <section className="workspace-card"><p className="tiny-note">{error || "Wczytuję materiały…"}</p></section>;
const statusOptions = (list: string[], current: string) => (list.includes(current) || !current ? list : [current, ...list]);
const CHUNK = 4 * 1024 * 1024;
async function uploadNju(file: File, path: string, onProgress: (part: number) => void) {
    if (import.meta.env.DEV)
        throw new Error("Wgrywanie działa tylko na panelu na serwerze.");
    for (let offset = 0; offset < file.size; offset += CHUNK) {
        const response = await fetch(`/api/index.php?${new URLSearchParams({ action: "nju_upload", f: path, offset: String(offset) }).toString()}`, {
            method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/octet-stream", "X-CSRF-Token": getCsrfToken() }, body: file.slice(offset, offset + CHUNK)
        });
        if (!response.ok) {
            const data = await response.json().catch(() => ({}));
            throw new Error(typeof data.error === "string" ? data.error : `Błąd serwera: ${response.status}`);
        }
        onProgress(Math.min(1, (offset + CHUNK) / file.size));
    }
}
const langOrder = (a: Film, b: Film) => (a.jezyk === "EN" ? -1 : b.jezyk === "EN" ? 1 : 0);
export function NjuEpisodes({ nju }: {
    nju: Nju;
}) {
    const numbers = [...new Set(nju.films.map((film) => film.odcinek))].sort((a, b) => a - b);
    const [chosen, setChosen] = useState<number | null>(null);
    const [lang, setLang] = useState("EN");
    const change = (id: string, patch: Partial<Film>) => nju.setFilms((list) => list.map((film) => (film.id === id ? { ...film, ...patch } : film)));
    const addEpisode = () => {
        const number = Math.max(0, ...numbers) + 1;
        const stamp = Date.now().toString(36);
        const blank = (jezyk: string): Film => ({ id: `wlasny-${number}-${jezyk.toLowerCase()}-${stamp}`, odcinek: number, jezyk, tytul: "", opis: "", tagi: [], status: "pomysł", data_publikacji: "", link_yt: "" });
        nju.setFilms((list) => [...list, blank("EN"), blank("PL")]);
        setLang("EN");
        setChosen(number);
    };
    if (!nju.films.length && nju.error)
        return <Empty error={nju.error}/>;
    if (chosen === null)
        return <div className="page nju">
    <div className="nju-list-head"><h3>Odcinki <small>{numbers.length}</small></h3><button type="button" className="primary-button compact-button" onClick={addEpisode}><Plus size={14}/>Dodaj odcinek</button></div>
    <ul className="nju-list">{[...numbers].reverse().map((number) => {
                const en = nju.films.filter((film) => film.odcinek === number).sort(langOrder)[0];
                return <li key={number}><button type="button" onClick={() => { setLang("EN"); setChosen(number); }}>
        {en?.miniatura_sciezka ? <img src={mediaUrl(en.miniatura_sciezka)} alt="" loading="lazy"/> : <span className="nju-thumb-empty"/>}
        <span className="nju-list-main"><b>Odcinek {number}</b><span>{en?.tytul || "bez tytułu"}</span></span>
        <em><i className={`nju-status is-${slug(en?.status ?? "")}`}>{en?.status}</i>{en?.data_publikacji ? <i>{plDate(en.data_publikacji)}</i> : null}</em><ChevronRight size={16}/></button></li>;
            })}</ul>
  </div>;
    const versions = nju.films.filter((film) => film.odcinek === chosen).sort(langOrder);
    const film = versions.find((one) => one.jezyk === lang) ?? versions[0];
    return <div className="page nju">
    <button type="button" className="mini-link nju-back" onClick={() => setChosen(null)}><ArrowLeft size={14}/>Lista odcinków</button>
    <div className="nju-episode-head"><h2>Odcinek {chosen}</h2>
      <span className="nju-lang-switch" role="group" aria-label="Wersja">{versions.map((one) => <button key={one.id} type="button" className={one.id === film?.id ? "is-on" : ""} onClick={() => setLang(one.jezyk)}>{one.jezyk === "EN" ? "Wersja angielska" : "Wersja polska"}</button>)}</span></div>
    {film && <FilmCard key={film.id} film={film} change={(patch) => change(film.id, patch)}/>}
    {versions[0]?.karta_sciezka && <TextPreview path={versions[0].karta_sciezka} label="Karta odcinka"/>}
  </div>;
}
function MediaDrop({ film, kind, change }: {
    film: Film;
    kind: "film" | "miniatura";
    change: (patch: Partial<Film>) => void;
}) {
    const [progress, setProgress] = useState<number | null>(null);
    const [over, setOver] = useState(false);
    const [error, setError] = useState("");
    const path = kind === "film" ? film.plik_sciezka : film.miniatura_sciezka;
    const take = async (file?: File) => {
        if (!file)
            return;
        const video = file.type.startsWith("video/");
        const image = file.type.startsWith("image/");
        if ((kind === "film" && !video) || (kind === "miniatura" && !image)) {
            setError(kind === "film" ? "Tu wrzuć film (.mp4)." : "Tu wrzuć obrazek (.jpg, .png).");
            return;
        }
        const ext = (file.name.split(".").pop() ?? (video ? "mp4" : "jpg")).toLowerCase();
        const target = `wlasne/odcinek-${film.odcinek}/${film.jezyk.toLowerCase()}-${kind}-${Date.now().toString(36)}.${ext}`;
        setError("");
        setProgress(0);
        try {
            await uploadNju(file, target, setProgress);
            change(kind === "film" ? { plik_sciezka: target } : { miniatura_sciezka: target });
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : "Nie udało się wgrać pliku.");
        }
        finally {
            setProgress(null);
        }
    };
    return <figure className={`nju-drop ${over ? "is-over" : ""}`} onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(event) => { event.preventDefault(); setOver(false); void take(event.dataTransfer.files[0]); }}>
    {path ? (kind === "film" ? <video src={mediaUrl(path)} controls preload="none" poster={film.miniatura_sciezka ? mediaUrl(film.miniatura_sciezka) : undefined}/> : <img src={mediaUrl(path)} alt="Miniatura" loading="lazy"/>)
            : <div className="nju-drop-empty">{kind === "film" ? "Przeciągnij tu film (.mp4)" : "Przeciągnij tu miniaturę"}</div>}
    {progress !== null && <div className="nju-progress"><i style={{ width: `${Math.round(progress * 100)}%` }}/><small>Wgrywam… {Math.round(progress * 100)}%</small></div>}
    {error && <p className="tiny-note negative">{error}</p>}
    <figcaption><label className="nju-copy"><Plus size={14}/>{path ? "Podmień" : "Wybierz plik"}<input type="file" hidden accept={kind === "film" ? "video/*" : "image/*"} onChange={(event) => { void take(event.target.files?.[0]); event.target.value = ""; }}/></label>
      {path && <DownloadLink path={path} label={kind === "film" ? "Pobierz film" : "Pobierz miniaturę"}/>}</figcaption>
  </figure>;
}
function FilmCard({ film, change }: {
    film: Film;
    change: (patch: Partial<Film>) => void;
}) {
    const tags = film.tagi.join(", ");
    const videoId = youtubeVideoId(film.link_yt);
    return <section className="workspace-card nju-card nju-episode">
    <div className="nju-episode-media"><small>Miniatura</small><MediaDrop film={film} kind="miniatura" change={change}/><small>Film</small><MediaDrop film={film} kind="film" change={change}/></div>
    <div className="nju-episode-text">
      <div className="nju-row"><Field label="Status"><select value={film.status} onChange={(event) => change({ status: event.target.value })} aria-label="Status">{statusOptions(filmStatuses, film.status).map((status) => <option key={status}>{status}</option>)}</select></Field>
        <Field label="Data publikacji"><input type="date" value={film.data_publikacji} onChange={(event) => change({ data_publikacji: event.target.value })}/></Field></div>
      <Field label="Tytuł" copy={film.tytul}><input value={film.tytul} placeholder="Wklej tytuł" onChange={(event) => change({ tytul: event.target.value })}/></Field>
      <Field label="Opis (z rozdziałami)" copy={film.opis}><textarea rows={10} value={film.opis} placeholder="Wklej opis" onChange={(event) => change({ opis: event.target.value })}/></Field>
      <Field label="Tagi" copy={tags}><textarea rows={2} value={tags} placeholder="Wklej tagi, po przecinku" onChange={(event) => change({ tagi: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean) })}/></Field>
      <Field label="Link YouTube"><span className="nju-link"><input value={film.link_yt} placeholder="https://youtu.be/…" onChange={(event) => change({ link_yt: event.target.value })}/>{film.link_yt && <a href={film.link_yt} target="_blank" rel="noreferrer" aria-label="Otwórz"><ExternalLink size={14}/></a>}</span></Field>
      {videoId && <img className="nju-yt" src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`} alt="Podgląd z YouTube" loading="lazy"/>}
      <TextPreview path={film.scenariusz_sciezka} label="Scenariusz"/>
    </div>
  </section>;
}
export function NjuShorts({ nju }: {
    nju: Nju;
}) {
    const today = isoDate();
    const [openId, setOpenId] = useState<string | null>(null);
    if (!nju.rolki.length)
        return <Empty error={nju.error}/>;
    const change = (id: string, patch: Partial<Rolka>) => nju.setRolki((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    const waiting = nju.rolki.filter((item) => !/opublikowan/.test(item.status)).sort((a, b) => (a.data_publikacji || "9999").localeCompare(b.data_publikacji || "9999"));
    const next = waiting.find((item) => item.data_publikacji >= today) ?? waiting[0];
    const groups = [...new Set(nju.rolki.map((item) => item.odcinek))];
    const opened = nju.rolki.find((item) => item.id === openId);
    return <div className="page nju">
    {next && <section className="workspace-card nju-today"><small>Co dziś wrzucić · {next.data_publikacji === today ? "dziś" : plDate(next.data_publikacji)}</small><h3>{next.numer} · {next.jezyk} · {next.tytul}</h3>
      <div className="nju-buttons"><CopyButton text={next.tytul} label="Kopiuj tytuł"/><CopyButton text={next.opis} label="Kopiuj opis"/><CopyButton text={next.tagi.join(", ")} label="Kopiuj tagi"/><DownloadLink path={next.plik_sciezka} label="Pobierz rolkę"/></div></section>}
    
    {opened && <button type="button" className="mini-link nju-back" onClick={() => setOpenId(null)}><ArrowLeft size={14}/>Lista rolek</button>}
    {!opened && groups.map((group) => <section key={group}><h3 className="amazon-subhead">Odcinek {nju.films.find((film) => film.id.startsWith(group))?.odcinek ?? group}</h3>
      <ul className="nju-list">{nju.rolki.filter((item) => item.odcinek === group).map((item) => <li key={item.id}><button type="button" onClick={() => setOpenId(item.id)}><b>{item.numer}</b><span>{item.tytul}</span>
        <em><i><span className={`nju-lang is-${item.jezyk.toLowerCase()}`}>{item.jezyk}</span>{item.status}{item.data_publikacji ? ` · ${plDate(item.data_publikacji)}` : ""}</i></em><ChevronRight size={16}/></button></li>)}</ul></section>)}
    {opened && [opened].map((item) => <div key={item.id} className="nju-shorts is-one"><article className="workspace-card nju-short">
        <header><b>{item.numer}</b><span className={`nju-lang is-${item.jezyk.toLowerCase()}`}>{item.jezyk}</span>{item.dlugosc_s && <small>{item.dlugosc_s} s</small>}
          <select value={item.status} onChange={(event) => change(item.id, { status: event.target.value })} aria-label="Status">{statusOptions(rolkaStatuses, item.status).map((status) => <option key={status}>{status}</option>)}</select></header>
        {item.miniatura_sciezka && <img src={mediaUrl(item.miniatura_sciezka)} alt="" loading="lazy"/>}
        <Field label="Tytuł" copy={item.tytul}><input value={item.tytul} onChange={(event) => change(item.id, { tytul: event.target.value })}/></Field>
        <Field label="Opis" copy={item.opis}><textarea rows={2} value={item.opis} onChange={(event) => change(item.id, { opis: event.target.value })}/></Field>
        <Field label="Tagi" copy={item.tagi.join(", ")}><input value={item.tagi.join(", ")} onChange={(event) => change(item.id, { tagi: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean) })}/></Field>
        <div className="nju-row"><Field label="Data"><input type="date" value={item.data_publikacji} onChange={(event) => change(item.id, { data_publikacji: event.target.value })}/></Field>
          <Field label="Link"><span className="nju-link"><input value={item.link_yt} onChange={(event) => change(item.id, { link_yt: event.target.value })}/>{item.link_yt && <a href={item.link_yt} target="_blank" rel="noreferrer" aria-label="Otwórz"><ExternalLink size={14}/></a>}</span></Field></div>
        <div className="nju-buttons">{item.powiazany_film && <small>Film: {item.powiazany_film}</small>}<DownloadLink path={item.plik_sciezka}/></div>
      </article></div>)}
  </div>;
}
export function NjuCalendar({ nju }: {
    nju: Nju;
}) {
    const items = [...nju.films.map((film) => ({ id: film.id, date: film.data_publikacji, lang: film.jezyk, label: `Odcinek ${film.odcinek}`, title: film.tytul, status: film.status, film: true })),
        ...nju.rolki.map((item) => ({ id: item.id, date: item.data_publikacji, lang: item.jezyk, label: item.numer, title: item.tytul, status: item.status, film: false }))];
    const dated = items.filter((item) => item.date);
    const monday = (date: string) => { const value = new Date(`${date}T12:00:00`); value.setDate(value.getDate() - ((value.getDay() + 6) % 7)); return isoDate(value); };
    const weeks = [...new Set(dated.map((item) => monday(item.date)))].sort();
    const undated = items.filter((item) => !item.date);
    if (!items.length)
        return <Empty error={nju.error}/>;
    return <div className="page nju">
    <p className="tiny-note">Rytm: odcinek we wtorek, rolki w pozostałe dni. Wpisy z datą trafiają też do wspólnego Kalendarza panelu.</p>
    {weeks.map((week) => <section key={week} className="workspace-card nju-week"><h3>Tydzień od {plDate(week)}</h3><div className="nju-week-cols">{["EN", "PL"].map((lang) => <div key={lang}><span className={`nju-lang is-${lang.toLowerCase()}`}>{lang}</span>
      <ul>{dated.filter((item) => item.lang === lang && monday(item.date) === week).sort((a, b) => a.date.localeCompare(b.date)).map((item) => <li key={item.id} className={item.film ? "is-film" : ""}><small>{plDate(item.date)}</small><b>{item.label}</b><span>{item.title}</span><em>{item.status}</em></li>)}</ul></div>)}</div></section>)}
    {undated.length > 0 && <section className="workspace-card nju-week"><h3>Bez daty</h3><ul>{undated.map((item) => <li key={item.id}><span className={`nju-lang is-${item.lang.toLowerCase()}`}>{item.lang}</span><b>{item.label}</b><span>{item.title}</span><em>{item.status}</em></li>)}</ul></section>}
  </div>;
}
export function NjuResults({ nju }: {
    nju: Nju;
}) {
    const { data, error } = useYouTubeData();
    const [ypp, setYpp] = useStoredState<{
        godziny?: number;
        shorts?: number;
    }>("seria:ypp", {});
    const subs = data?.channel?.subscribers ?? null;
    const change = (id: string, patch: Partial<Film>) => nju.setFilms((list) => list.map((film) => (film.id === id ? { ...film, ...patch } : film)));
    const bar = (label: string, value: number | null, goal: number, unit: string, input?: ReactNode) => <div className="nju-goal"><div><b>{label}</b><span>{value === null ? "—" : value.toLocaleString("pl-PL")} / {goal.toLocaleString("pl-PL")} {unit}</span>{input}</div><i><b style={{ width: `${Math.min(100, ((value ?? 0) / goal) * 100)}%` }}/></i></div>;
    const number = (raw: string) => (raw.trim() === "" ? undefined : Number(raw.replace(",", ".")));
    return <div className="page nju">
    <section className="workspace-card"><h3>Program Partnerski YouTube</h3><p className="tiny-note">1000 subskrypcji i 4000 h oglądania w 12 miesięcy albo 10 mln wyświetleń Shorts w 90 dni. Subskrypcje z połączenia „Kanał YouTube”{error ? ` (${error})` : ""}; godziny i Shorts przepisz z YouTube Studio → Zarabiaj.</p>
      {bar("Subskrypcje", subs, 1000, "")}
      {bar("Godziny oglądania (12 mies.)", ypp.godziny ?? null, 4000, "h", <input inputMode="decimal" defaultValue={ypp.godziny ?? ""} onBlur={(event) => setYpp((current) => ({ ...current, godziny: number(event.target.value) }))} placeholder="wpisz" aria-label="Godziny"/>)}
      {bar("Wyświetlenia Shorts (90 dni)", ypp.shorts ?? null, 10000000, "", <input inputMode="numeric" defaultValue={ypp.shorts ?? ""} onBlur={(event) => setYpp((current) => ({ ...current, shorts: number(event.target.value) }))} placeholder="wpisz" aria-label="Shorts"/>)}
    </section>
    {nju.films.filter((film) => film.link_yt).map((film) => {
            const video = data?.videos.find((item) => item.id === youtubeVideoId(film.link_yt));
            const cell = (window: YtWindow | undefined) => window ? <><b>{window.views.toLocaleString("pl-PL")}</b> wyśw. · śr. {Math.round(window.averageViewDuration / 60)}:{String(Math.round(window.averageViewDuration % 60)).padStart(2, "0")} · +{window.subscribersGained} sub.{window.complete ? "" : " (w toku)"}</> : <span className="tiny-note">brak danych</span>;
            return <section key={film.id} className="workspace-card nju-result"><h3><span className={`nju-lang is-${film.jezyk.toLowerCase()}`}>{film.jezyk}</span>Odcinek {film.odcinek} · {film.tytul}</h3>
        <div className="nju-result-grid"><div><small>Po 7 dniach</small><p>{cell(video?.w7)}</p><label>CTR miniatury<input defaultValue={film.ctr7 ?? ""} onBlur={(event) => change(film.id, { ctr7: event.target.value })} placeholder="np. 6,2%"/></label></div>
          <div><small>Po 28 dniach</small><p>{cell(video?.w28)}</p><label>CTR miniatury<input defaultValue={film.ctr28 ?? ""} onBlur={(event) => change(film.id, { ctr28: event.target.value })} placeholder="np. 5,8%"/></label></div></div>
        <label className="nju-wide">Wniosek na następny odcinek<textarea rows={2} defaultValue={film.wniosek ?? ""} onBlur={(event) => change(film.id, { wniosek: event.target.value })}/></label></section>;
        })}
  </div>;
}
export function NjuWorld({ nju }: {
    nju: Nju;
}) {
    const [secret, setSecret] = useState(false);
    const w = nju.wiedza;
    if (!w)
        return <Empty error={nju.error}/>;
    const change = (id: string, patch: Partial<Tajemnica>) => nju.setMysteries((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    const places = ["swiat/miejsca/baza_wzorzec_dzien.png", "swiat/miejsca/baza_wzorzec_zmierzch.png", "swiat/miejsca/baza_wzorzec_noc.png", "swiat/miejsca/baza_wzorzec_z_daleka.png", "swiat/miejsca/wioska_wzorzec_v3.png"];
    return <div className="page nju">
    <section className="workspace-card"><h3>Przekrój bazy</h3><p className="tiny-note">Zasada Dawida: baza zawsze łączy się logicznie i wygląda tak samo.</p><img className="nju-wide-img" src={mediaUrl("swiat/miejsca/baza_przekroj_v2.png")} alt="Przekrój bazy"/></section>
    <section className="workspace-card"><h3>Świat · {String(w.serial.nazwa_en)} / {String(w.serial.nazwa_pl)}</h3><ul className="nju-facts">{w.swiat.map((item) => <li key={item.fakt}><span>{item.fakt}</span><em className={/decyzja/.test(item.zrodlo) ? "is-decision" : ""}>{item.zrodlo}</em></li>)}</ul>
      <NjuNotes section="swiat"/></section>
    <section className="workspace-card"><h3>Postacie</h3><ul className="nju-facts">{w.postacie.map((item) => <li key={item.kto}><span><b>{item.kto}</b> — {item.opis}</span><em className={/^decyzja/.test(item.zrodlo) ? "is-decision" : ""}>{item.zrodlo}</em></li>)}</ul>
      <div className="nju-gallery">{["swiat/postacie/straznik_v2_stroj_stacyjny_futurystyczny.png", "swiat/postacie/straznik_v2_stroj_zewnetrzny_helm.png", "swiat/postacie/pies_v1_karta.png", ...places].map((path) => <a key={path} href={mediaUrl(path)} target="_blank" rel="noreferrer"><img src={mediaUrl(path)} alt={path.split("/").pop()} loading="lazy"/></a>)}</div></section>
    <section className="workspace-card nju-secret"><button type="button" className="mini-link strong" onClick={() => setSecret(!secret)}><ChevronDown size={12} className={secret ? "is-open" : ""}/>Tło sezonu · tylko dla Ciebie</button>
      {secret && <div><p><b>Wybrane:</b> {w.tlo_sezonu_tajne.wybrane}</p><p><b>Otwarte:</b></p><ul>{w.tlo_sezonu_tajne.otwarte.map((item) => <li key={item}>{item}</li>)}</ul><p><b>Pomysły na później:</b></p><ul>{w.tlo_sezonu_tajne.pomysly_na_pozniej.map((item) => <li key={item}>{item}</li>)}</ul></div>}</section>
    <section className="workspace-card"><h3>Tajemnice</h3><div className="ot-wrap"><table className="nju-table"><thead><tr><th>Pytanie</th><th>Zasiane</th><th>Odpowiedź</th><th>Status</th><th>Notatka</th></tr></thead>
      <tbody>{nju.mysteries.map((item) => <tr key={item.id} className={`is-${slug(item.status)}`}><td>{item.pytanie}</td><td>{item.zasiane ? `odc. ${item.zasiane}` : "—"}</td>
        <td><input inputMode="numeric" defaultValue={item.odpowiedz ?? ""} onBlur={(event) => change(item.id, { odpowiedz: event.target.value ? Number(event.target.value) : null })} placeholder="odc."/></td>
        <td><select value={item.status} onChange={(event) => change(item.id, { status: event.target.value })}>{statusOptions(mysteryStatuses, item.status).map((status) => <option key={status}>{status}</option>)}</select></td>
        <td><input defaultValue={item.notatka ?? ""} onBlur={(event) => change(item.id, { notatka: event.target.value })}/></td></tr>)}</tbody></table></div></section>
  </div>;
}
function NjuNotes({ section }: {
    section: string;
}) {
    const [notes, setNotes] = useStoredState<Dopisek[]>("seria:dopiski", []);
    const [draft, setDraft] = useState("");
    const own = notes.filter((note) => note.sekcja === section);
    return <div className="nju-notes">{own.length > 0 && <ul className="nju-facts">{own.map((note) => <li key={note.id}><span>{note.tekst}</span><em className="is-decision">dopisane</em><button className="icon-button" onClick={() => setNotes((list) => list.filter((item) => item.id !== note.id))} aria-label="Usuń"><Trash2 size={12}/></button></li>)}</ul>}
    <form onSubmit={(event) => { event.preventDefault(); if (!draft.trim())
        return; setNotes((list) => [...list, { id: newId(), sekcja: section, tekst: draft.trim() }]); setDraft(""); }}><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Dopisz punkt…"/><button className="secondary-button" type="submit"><Plus size={13}/>Dodaj</button></form></div>;
}
export function NjuProduction({ nju }: {
    nju: Nju;
}) {
    const next = Math.max(0, ...nju.films.map((film) => film.odcinek)) + 1;
    const [done, setDone] = useStoredState<Record<string, number[]>>("seria:produkcja", {});
    const list = done[String(next)] ?? [];
    const plan = useText(nju.wiedza?.plan_odcinka_3 && next === 3 ? nju.wiedza.plan_odcinka_3 : undefined);
    return <div className="page nju">
    <section className="workspace-card"><h3>Odcinek {next} · {list.length}/{stages.length}</h3><ol className="nju-stages">{stages.map((stage, index) => <li key={stage} className={list.includes(index) ? "is-done" : ""}><label><input type="checkbox" checked={list.includes(index)} onChange={() => setDone((current) => ({ ...current, [String(next)]: list.includes(index) ? list.filter((item) => item !== index) : [...list, index] }))}/>{stage}</label></li>)}</ol></section>
    {plan && <section className="workspace-card"><h3>Plan odcinka {next}</h3><pre className="nju-pre">{plan}</pre></section>}
    <section className="workspace-card"><TextPreview path="produkcja/INSTRUKCJA_PRODUKCJI.md" label="Instrukcja produkcji krok po kroku"/></section>
  </div>;
}
export function NjuRules({ nju }: {
    nju: Nju;
}) {
    const w = nju.wiedza;
    if (!w)
        return <Empty error={nju.error}/>;
    const link = (text: string) => { const match = text.match(/^(https?:\/\/\S+)\s*(.*)$/); return match ? <><a href={match[1]} target="_blank" rel="noreferrer">{match[1]}</a> {match[2]}</> : text; };
    return <div className="page nju">
    <section className="workspace-card"><h3>Zasady Dawida</h3><ol className="nju-list">{w.zasady_dawida.map((item) => <li key={item}>{item}</li>)}</ol><NjuNotes section="zasady"/></section>
    <section className="workspace-card"><h3>Głosy i narzędzia</h3><ul className="nju-list">{w.glosy_i_narzedzia.map((item) => <li key={item}>{item}</li>)}</ul></section>
    <section className="workspace-card"><h3>Kanały wzorcowe</h3><ul className="nju-list">{w.referencje.map((item) => <li key={item.kanal}><b>{item.kanal}</b> — {item.notatka}</li>)}</ul></section>
    <section className="workspace-card"><h3>YouTube: fakty ze źródłami</h3><p>{w.youtube.monetyzacja}</p><ul className="nju-list">{w.youtube.zrodla.map((item) => <li key={item}>{link(item)}</li>)}{Object.entries(w.youtube.kanaly).map(([lang, text]) => <li key={lang}><b>{lang}:</b> {text}</li>)}</ul></section>
  </div>;
}
export function NjuCosts() {
    const [rows, setRows] = useStoredState<Koszt[]>("seria:koszty", []);
    const sorted = [...rows].sort((a, b) => b.miesiac.localeCompare(a.miesiac));
    const value = (raw: string) => { const parsed = Number(raw.replace(/\s/g, "").replace(",", ".")); return raw.trim() === "" || Number.isNaN(parsed) ? undefined : parsed; };
    const change = (id: string, patch: (row: Koszt) => Koszt) => setRows((list) => list.map((row) => (row.id === id ? patch(row) : row)));
    const add = () => { const month = isoDate().slice(0, 7); if (rows.some((row) => row.miesiac === month))
        return; setRows((list) => [...list, { id: newId(), miesiac: month, narzedzia: {} }]); };
    return <div className="page nju"><section className="workspace-card"><h3>Koszty i przychód (PLN miesięcznie)</h3>
    <div className="ot-wrap"><table className="nju-table"><thead><tr><th>Miesiąc</th>{tools.map((tool) => <th key={tool}>{tool}</th>)}<th>Razem koszty</th><th>Przychód</th><th>Wynik</th><th /></tr></thead>
      <tbody>{sorted.map((row) => {
            const total = Object.values(row.narzedzia).reduce((sum, item) => sum + item, 0);
            const result = (row.przychod ?? 0) - total;
            return <tr key={row.id}><td><input type="month" value={row.miesiac} onChange={(event) => change(row.id, (current) => ({ ...current, miesiac: event.target.value }))}/></td>
          {tools.map((tool) => <td key={tool}><input inputMode="decimal" defaultValue={row.narzedzia[tool] ?? ""} onBlur={(event) => change(row.id, (current) => { const narzedzia = { ...current.narzedzia }; const parsed = value(event.target.value); if (parsed === undefined)
                delete narzedzia[tool];
            else
                narzedzia[tool] = parsed; return { ...current, narzedzia }; })} placeholder="—"/></td>)}
          <td>{money(total)}</td><td><input inputMode="decimal" defaultValue={row.przychod ?? ""} onBlur={(event) => change(row.id, (current) => ({ ...current, przychod: value(event.target.value) }))} placeholder="—"/></td>
          <td className={result >= 0 ? "is-plus" : "is-minus"}>{money(result)}</td><td><button className="icon-button" onClick={() => { if (window.confirm("Usunąć ten miesiąc?"))
                setRows((list) => list.filter((item) => item.id !== row.id)); }} aria-label="Usuń"><Trash2 size={13}/></button></td></tr>;
        })}</tbody></table></div>
    <button className="mini-link" onClick={add}><Plus size={12}/>dodaj bieżący miesiąc</button></section></div>;
}
export function NjuGraphics({ nju }: {
    nju: Nju;
}) {
    if (!nju.kanal)
        return <Empty error={nju.error}/>;
    const names: Record<string, string> = { profilowe: "Zdjęcie profilowe", baner: "Baner 2560×1440", znak_wodny: "Znak wodny" };
    return <div className="page nju"><div className="nju-graphics">{Object.entries(nju.kanal.grafiki).map(([key, path]) => <section key={key} className="workspace-card"><h3>{names[key] ?? key}</h3><img src={mediaUrl(path)} alt={names[key] ?? key} loading="lazy"/><DownloadLink path={path}/></section>)}</div></div>;
}
