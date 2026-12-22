import { useEffect, useMemo, useRef, useState, type ClipboardEvent as ReactClipboardEvent } from "react";
import { CheckCircle2, Clapperboard, Clock3, ExternalLink, Eye, Link2, Loader2, Pin, Play, Plus, RotateCcw, Search, Shuffle, Star, Trash2, X, } from "lucide-react";
import { api, newId, useStoredState } from "./store";
import "./videos.css";
type VideoStatus = "do" | "oglądam" | "obejrzane";
type Video = {
    id: string;
    url: string;
    title: string;
    author: string;
    authorUrl?: string;
    image: string;
    site: string;
    seconds: number;
    status: VideoStatus;
    addedAt: string;
    watchedAt?: string;
    rating?: number;
    note?: string;
    tags: string[];
    pinned?: boolean;
    stopAt?: string;
};
type Preview = {
    url: string;
    title: string;
    author?: string;
    authorUrl?: string;
    image: string;
    site: string;
    seconds?: number;
    duration?: string;
};
const statusLabel: Record<VideoStatus, string> = { do: "Do obejrzenia", "oglądam": "Oglądam", obejrzane: "Obejrzane" };
const timeFilters = [{ label: "do 15 min", max: 15 * 60 }, { label: "do 30 min", max: 30 * 60 }, { label: "do 1 h", max: 3600 }];
const youtubeId = (url: string) => url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/|v\/))([A-Za-z0-9_-]{11})/)?.[1] ?? "";
const vimeoId = (url: string) => url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1] ?? "";
const clock = (total: number) => {
    if (!total)
        return "";
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
};
const longTime = (total: number) => { const h = Math.floor(total / 3600), m = Math.round((total % 3600) / 60); return h ? `${h} h ${m} min` : `${m} min`; };
const parseClock = (text: string) => text.trim().split(":").reduce((sum, part) => sum * 60 + (Number(part) || 0), 0);
const day = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
const sameVideo = (a: string, b: string) => { const ya = youtubeId(a); return ya ? ya === youtubeId(b) : a.replace(/\/$/, "") === b.replace(/\/$/, ""); };
const hostName = (url: string) => { try {
    return new URL(url).hostname.replace(/^www\./, "");
}
catch {
    return "link";
} };
async function fetchPreview(url: string): Promise<Preview> {
    const id = youtubeId(url);
    const base: Preview = { url: id ? `https://www.youtube.com/watch?v=${id}` : url, title: "", image: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "", site: id ? "YouTube" : hostName(url) };
    try {
        const found = await api<Preview>("link_preview", "POST", { url });
        if (found.title)
            return { ...base, ...found, image: found.image || base.image };
    }
    catch { }
    try {
        const response = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(base.url)}`);
        const data = await response.json() as {
            title?: string;
            author_name?: string;
            author_url?: string;
            thumbnail_url?: string;
            provider_name?: string;
            duration?: number;
        };
        if (data.title)
            return { ...base, title: data.title, author: data.author_name, authorUrl: data.author_url, image: base.image || data.thumbnail_url || "", site: data.provider_name || base.site, seconds: data.duration };
    }
    catch { }
    return base;
}
function Thumb({ video, onPlay }: {
    video: Video;
    onPlay: () => void;
}) {
    const [broken, setBroken] = useState(false);
    return <button type="button" className="vid-thumb" onClick={onPlay} aria-label="Odtwórz">
    {video.image && !broken ? <img src={video.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)}/> : <span className="vid-thumb-empty"><Clapperboard size={22}/></span>}
    <span className="vid-thumb-play"><Play size={18} fill="currentColor"/></span>
    {video.seconds > 0 && <span className="vid-thumb-time">{clock(video.seconds)}</span>}
    {video.status === "obejrzane" && <span className="vid-thumb-done"><CheckCircle2 size={14}/>Obejrzane</span>}
  </button>;
}
function Stars({ value, onChange }: {
    value?: number;
    onChange: (value: number | undefined) => void;
}) {
    return <span className="vid-stars">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className={(value ?? 0) >= n ? "is-on" : ""} onClick={() => onChange(value === n ? undefined : n)} aria-label={`Ocena ${n}`}><Star size={14}/></button>)}</span>;
}
function Player({ video, onClose, onChange }: {
    video: Video;
    onClose: () => void;
    onChange: (patch: Partial<Video>) => void;
}) {
    const yt = youtubeId(video.url), vm = vimeoId(video.url);
    const start = video.stopAt ? parseClock(video.stopAt) : 0;
    const src = yt ? `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&origin=${encodeURIComponent(window.location.origin)}${start ? `&start=${start}` : ""}` : vm ? `https://player.vimeo.com/video/${vm}?autoplay=1${start ? `#t=${start}s` : ""}` : "";
    useEffect(() => {
        const key = (event: KeyboardEvent) => { if (event.key === "Escape")
            onClose(); };
        window.addEventListener("keydown", key);
        return () => window.removeEventListener("keydown", key);
    }, [onClose]);
    return <div className="vid-layer" onMouseDown={onClose}><div className="vid-modal" onMouseDown={(event) => event.stopPropagation()}>
    <div className="vid-modal-head"><div><strong>{video.title || video.url}</strong><small>{video.author || video.site}</small></div><button type="button" className="icon-button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    {src ? <div className="vid-frame"><iframe src={src} title={video.title} referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/></div>
            : <a className="vid-open-out" href={video.url} target="_blank" rel="noreferrer"><ExternalLink size={16}/>Ten film otworzysz tylko na jego stronie</a>}
    <div className="vid-modal-tools">
      <label>Zatrzymałem na <input value={video.stopAt ?? ""} onChange={(event) => onChange({ stopAt: event.target.value })} placeholder="np. 12:30"/></label>
      <Stars value={video.rating} onChange={(rating) => onChange({ rating })}/>
      {video.status !== "obejrzane"
            ? <button type="button" className="primary-button compact-button" onClick={() => { onChange({ status: "obejrzane", watchedAt: new Date().toISOString(), stopAt: "" }); }}><CheckCircle2 size={14}/>Obejrzane</button>
            : <button type="button" className="secondary-button compact-button" onClick={() => onChange({ status: "do", watchedAt: undefined })}><RotateCcw size={14}/>Do obejrzenia</button>}
    </div>
    <textarea className="vid-note" value={video.note ?? ""} onChange={(event) => onChange({ note: event.target.value })} placeholder="Co warto zapamiętać z tego filmu…" rows={3}/>
  </div></div>;
}
export function VideosPage() {
    const [videos, setVideos] = useStoredState<Video[]>("filmy:lista", []);
    const [link, setLink] = useState("");
    const [busy, setBusy] = useState(0);
    const [message, setMessage] = useState("");
    const [tab, setTab] = useState<VideoStatus | "all">("do");
    const [query, setQuery] = useState("");
    const [tag, setTag] = useState("");
    const [maxTime, setMaxTime] = useState(0);
    const [sort, setSort] = useState<"new" | "old" | "short" | "long">("new");
    const [playing, setPlaying] = useState<string | null>(null);
    const [lucky, setLucky] = useState<string | null>(null);
    const [tagEdit, setTagEdit] = useState<string | null>(null);
    const luckyRef = useRef<HTMLElement | null>(null);
    const patch = (id: string, change: Partial<Video>) => setVideos((list) => list.map((video) => video.id === id ? { ...video, ...change } : video));
    const add = async (raw: string) => {
        const urls = raw.split(/\s+/).map((part) => part.trim()).filter((part) => /^https?:\/\//i.test(part));
        if (!urls.length) {
            setMessage("Wklej link zaczynający się od https://");
            return;
        }
        setMessage("");
        setLink("");
        for (const url of urls) {
            if (videos.some((video) => sameVideo(video.url, url))) {
                setMessage("Ten film już jest na liście.");
                continue;
            }
            const id = newId();
            const yt = youtubeId(url);
            setVideos((list) => [{ id, url, title: "", author: "", image: yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : "", site: yt ? "YouTube" : hostName(url), seconds: 0, status: "do", addedAt: new Date().toISOString(), tags: [] }, ...list]);
            setBusy((n) => n + 1);
            fetchPreview(url).then((found) => patch(id, {
                url: found.url || url, title: found.title, author: found.author ?? "", authorUrl: found.authorUrl, image: found.image, site: found.site,
                seconds: found.seconds || (found.duration ? parseClock(found.duration) : 0),
            })).finally(() => setBusy((n) => n - 1));
        }
    };
    useEffect(() => {
        const paste = (event: ClipboardEvent) => {
            const target = event.target as HTMLElement | null;
            if (target && (target.closest("input, textarea, [contenteditable='true']")))
                return;
            const text = event.clipboardData?.getData("text") ?? "";
            if (/^\s*https?:\/\//i.test(text)) {
                event.preventDefault();
                void add(text);
            }
        };
        window.addEventListener("paste", paste);
        return () => window.removeEventListener("paste", paste);
    });
    useEffect(() => { if (lucky)
        luckyRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [lucky]);
    const tags = useMemo(() => [...new Set(videos.flatMap((video) => video.tags))].sort((a, b) => a.localeCompare(b, "pl")), [videos]);
    const counts = useMemo(() => ({ do: videos.filter((v) => v.status === "do").length, "oglądam": videos.filter((v) => v.status === "oglądam").length, obejrzane: videos.filter((v) => v.status === "obejrzane").length, all: videos.length }), [videos]);
    const waiting = videos.filter((video) => video.status !== "obejrzane");
    const waitingTime = waiting.reduce((sum, video) => sum + video.seconds, 0);
    const [weekAgo] = useState(() => new Date(Date.now() - 7 * 86400000).toISOString());
    const watchedWeek = videos.filter((video) => video.watchedAt && video.watchedAt >= weekAgo).length;
    const shown = useMemo(() => {
        const needle = query.trim().toLowerCase();
        const list = videos.filter((video) => (tab === "all" || video.status === tab)
            && (!tag || video.tags.includes(tag))
            && (!maxTime || (video.seconds > 0 && video.seconds <= maxTime))
            && (!needle || `${video.title} ${video.author} ${video.note ?? ""} ${video.tags.join(" ")}`.toLowerCase().includes(needle)));
        const order = { new: (a: Video, b: Video) => b.addedAt.localeCompare(a.addedAt), old: (a: Video, b: Video) => a.addedAt.localeCompare(b.addedAt), short: (a: Video, b: Video) => (a.seconds || 1e9) - (b.seconds || 1e9), long: (a: Video, b: Video) => b.seconds - a.seconds }[sort];
        return list.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || order(a, b));
    }, [videos, tab, tag, maxTime, query, sort]);
    const pickRandom = () => {
        const pool = shown.filter((video) => video.status !== "obejrzane");
        const from = pool.length ? pool : waiting;
        if (!from.length) {
            setMessage("Nie ma filmów do wylosowania.");
            return;
        }
        setLucky(from[Math.floor(Math.random() * from.length)].id);
    };
    const remove = (video: Video) => { if (window.confirm(`Usunąć „${video.title || video.url}” z listy?`))
        setVideos((list) => list.filter((item) => item.id !== video.id)); };
    const current = videos.find((video) => video.id === playing);
    const play = (video: Video) => { if (video.status === "do")
        patch(video.id, { status: "oglądam" }); setPlaying(video.id); setLucky(null); };
    return <div className="page workspace-page vid-page">
    <section className="vid-hero">
      <div className="vid-hero-text"><h2><Clapperboard size={20}/>Filmy do obejrzenia</h2>
        <p>{counts.do + counts["oglądam"]} w kolejce{waitingTime > 0 && <> · razem ok. <b>{longTime(waitingTime)}</b></>} · {watchedWeek} obejrzane w tym tygodniu</p></div>
      <form className="vid-add" onSubmit={(event) => { event.preventDefault(); void add(link); }}>
        <Link2 size={16}/>
        <input value={link} onChange={(event) => setLink(event.target.value)} onPaste={(event: ReactClipboardEvent<HTMLInputElement>) => { const text = event.clipboardData.getData("text"); if (/^\s*https?:\/\//i.test(text)) {
        event.preventDefault();
        void add(text);
    } }} placeholder="Wklej link do filmu (YouTube, Vimeo, dowolna strona)…"/>
        {busy > 0 && <Loader2 size={15} className="vid-spin"/>}
        <button className="primary-button compact-button" type="submit"><Plus size={14}/>Dodaj</button>
      </form>
      {message ? <small className="vid-message">{message}</small> : <small className="vid-hint">Wystarczy też Ctrl+V w dowolnym miejscu tej strony. Kilka linków naraz też zadziała.</small>}
    </section>

    <div className="vid-bar">
      <div className="vid-tabs">{(["do", "oglądam", "obejrzane", "all"] as const).map((key) => <button key={key} type="button" className={tab === key ? "is-on" : ""} onClick={() => setTab(key)}>{key === "all" ? "Wszystkie" : statusLabel[key]}<span>{counts[key]}</span></button>)}</div>
      <div className="vid-tools">
        <label className="vid-search"><Search size={13}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj tytułu, twórcy, notatki…"/></label>
        <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label="Sortowanie"><option value="new">Najnowsze</option><option value="old">Najstarsze</option><option value="short">Najkrótsze</option><option value="long">Najdłuższe</option></select>
        <button type="button" className="secondary-button compact-button" onClick={pickRandom}><Shuffle size={14}/>Losuj</button>
      </div>
    </div>
    <div className="vid-chips">
      <span><Clock3 size={13}/>Mam czas:</span>
      {timeFilters.map((filter) => <button key={filter.max} type="button" className={maxTime === filter.max ? "is-on" : ""} onClick={() => setMaxTime(maxTime === filter.max ? 0 : filter.max)}>{filter.label}</button>)}
      {tags.length > 0 && <i />}
      {tags.map((name) => <button key={name} type="button" className={tag === name ? "is-on is-tag" : "is-tag"} onClick={() => setTag(tag === name ? "" : name)}>#{name}</button>)}
    </div>

    {shown.length ? <ul className="vid-list">{shown.map((video) => <li key={video.id} ref={video.id === lucky ? (node) => { luckyRef.current = node; } : undefined} className={`vid-row${video.id === lucky ? " is-lucky" : ""}${video.status === "obejrzane" ? " is-done" : ""}`}>
      <Thumb video={video} onPlay={() => play(video)}/>
      <div className="vid-info">
        <a className="vid-title" href={video.url} target="_blank" rel="noreferrer">{video.title || (busy ? "Pobieram dane filmu…" : video.url)}</a>
        <div className="vid-meta">
          {video.author && (video.authorUrl ? <a href={video.authorUrl} target="_blank" rel="noreferrer">{video.author}</a> : <span>{video.author}</span>)}
          <span>{video.site}</span>
          <span>dodano {day(video.addedAt)}</span>
          {video.watchedAt && <span>obejrzane {day(video.watchedAt)}</span>}
          {video.stopAt && video.status !== "obejrzane" && <span className="vid-stop">zatrzymane na {video.stopAt}</span>}
        </div>
        <div className="vid-tags">
          {video.tags.map((name) => <button key={name} type="button" onClick={() => patch(video.id, { tags: video.tags.filter((t) => t !== name) })} title="Kliknij, żeby usunąć">#{name}<X size={10}/></button>)}
          {tagEdit === video.id
                    ? <input autoFocus className="vid-tag-input" placeholder="kategoria + Enter" list="vid-tag-list" onBlur={() => setTagEdit(null)} onKeyDown={(event) => {
                            if (event.key === "Escape")
                                setTagEdit(null);
                            if (event.key !== "Enter")
                                return;
                            const value = event.currentTarget.value.trim().replace(/^#/, "");
                            if (value && !video.tags.includes(value))
                                patch(video.id, { tags: [...video.tags, value] });
                            setTagEdit(null);
                        }}/>
                    : <button type="button" className="vid-tag-add" onClick={() => setTagEdit(video.id)}><Plus size={10}/>kategoria</button>}
        </div>
        {video.note && <p className="vid-row-note">{video.note}</p>}
      </div>
      <div className="vid-side">
        <select className={`vid-status is-${video.status}`} value={video.status} onChange={(event) => { const status = event.target.value as VideoStatus; patch(video.id, { status, watchedAt: status === "obejrzane" ? new Date().toISOString() : undefined }); }}>
          {(Object.keys(statusLabel) as VideoStatus[]).map((key) => <option key={key} value={key}>{statusLabel[key]}</option>)}
        </select>
        <Stars value={video.rating} onChange={(rating) => patch(video.id, { rating })}/>
        <div className="vid-actions">
          <button type="button" className={`icon-button${video.pinned ? " is-pinned" : ""}`} onClick={() => patch(video.id, { pinned: !video.pinned })} aria-label="Przypnij na górze" title="Przypnij na górze"><Pin size={14}/></button>
          <button type="button" className="icon-button" onClick={() => play(video)} aria-label="Oglądaj w panelu" title="Oglądaj w panelu"><Eye size={14}/></button>
          <a className="icon-button" href={video.url} target="_blank" rel="noreferrer" aria-label="Otwórz na stronie" title="Otwórz na stronie"><ExternalLink size={14}/></a>
          <button type="button" className="icon-button" onClick={() => remove(video)} aria-label="Usuń" title="Usuń"><Trash2 size={14}/></button>
        </div>
      </div>
    </li>)}</ul>
            : <div className="vid-empty"><Clapperboard size={30}/><strong>{videos.length ? "Nic tu nie pasuje" : "Lista jest pusta"}</strong><p>{videos.length ? "Zmień zakładkę albo filtry." : "Wklej link do filmu powyżej albo naciśnij Ctrl+V na tej stronie."}</p></div>}
    <datalist id="vid-tag-list">{tags.map((name) => <option key={name} value={name}/>)}</datalist>
    {current && <Player video={current} onClose={() => setPlaying(null)} onChange={(change) => patch(current.id, change)}/>}
  </div>;
}
