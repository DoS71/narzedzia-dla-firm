import { useState, type CSSProperties, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { BarChart3, BookOpen, CalendarDays, Film, Globe, Image as ImageIcon, ListTodo, PlaySquare, Smartphone, Wallet, type LucideIcon } from "lucide-react";
import { useYouTubeData } from "./youtubeData";
import { TabStrip } from "./MarketplaceHub";
import { ChannelContext } from "./store";
import { PrivateTaskBoard, TaskBoard, useFirmaPrivate } from "./FirmaTasks";
import YouTubeChannelPage from "./YouTubeChannel";
import { AutomationPage } from "./AutomationPage";
import { DsProjectsPage, RssPage, YoutubeCommentsPage } from "./OperationsPages";
import { BlogPage, PostsPage, YouTubeStudioPage } from "./MediaPages";
import { NjuCosts, NjuEpisodes, NjuGraphics, NjuResults, NjuRules, NjuShorts, NjuWorld, useNjuData } from "./NotJustUs";
function MergedTabs<T extends string>({ tabs, initial }: {
    tabs: {
        id: T;
        label: string;
        page: ReactNode;
    }[];
    initial: T;
}) {
    const [tab, setTab] = useState<T>(initial);
    return <>
    
    <div className="page merged-head amazon-page"><div className="tab-rows"><TabStrip active={tab}>{tabs.map((item) => <button key={item.id} className={tab === item.id ? "selected" : ""} onClick={() => setTab(item.id)}>{item.label}</button>)}</TabStrip></div></div>
    {tabs.find((item) => item.id === tab)?.page}
  </>;
}
export function YouTubePage({ initial = "kanal" }: {
    initial?: "kanal" | "plan" | "komentarze";
}) {
    return <MergedTabs key={initial} initial={initial} tabs={[
            { id: "todo", label: "To do", page: <div className="page"><PrivateTaskBoard area="yt-dawid"/></div> },
            { id: "kanal", label: "Kanał i synchronizacja", page: <YouTubeChannelPage /> },
            { id: "plan", label: "Plan publikacji", page: <YouTubeStudioPage /> },
            { id: "komentarze", label: "Komentarze", page: <YoutubeCommentsPage /> },
        ]}/>;
}
export function PostsBlogPage({ initial = "artykuly" }: {
    initial?: "artykuly" | "social" | "rss";
}) {
    return <MergedTabs key={initial} initial={initial} tabs={[
            { id: "artykuly", label: "Artykuły · WordPress", page: <BlogPage /> },
            { id: "social", label: "Posty w social media", page: <PostsPage /> },
            { id: "rss", label: "Kanał RSS", page: <RssPage /> },
        ]}/>;
}
export function DsPage({ initial = "projekty" }: {
    initial?: "projekty" | "automatyzacje";
}) {
    return <MergedTabs key={initial} initial={initial} tabs={[
            { id: "projekty", label: "Projekty", page: <DsProjectsPage /> },
            { id: "todo", label: "To do", page: <div className="page"><PrivateTaskBoard area="ds"/></div> },
            { id: "automatyzacje", label: "Automatyzacje n8n", page: <AutomationPage /> },
        ]}/>;
}
export function NotJustUsPage() {
    return <ChannelContext.Provider value="notjustus"><NotJustUsTabs /></ChannelContext.Provider>;
}
function NotJustUsTabs() {
    const [params] = useSearchParams();
    const nju = useNjuData();
    const tasks = useFirmaPrivate("notjustus");
    const yt = useYouTubeData();
    const [tab, setTab] = useState(params.get("youtube") ? "youtube" : "odcinki");
    const tabs: {
        id: string;
        label: string;
        icon: LucideIcon;
        page: ReactNode;
    }[] = [
        { id: "odcinki", label: "Odcinki", icon: Film, page: <NjuEpisodes nju={nju}/> },
        { id: "todo", label: "To do", icon: ListTodo, page: <PrivateTaskBoard area="notjustus"/> },
        { id: "rolki", label: "Rolki", icon: Smartphone, page: <NjuShorts nju={nju}/> },
        { id: "wyniki", label: "Wyniki", icon: BarChart3, page: <NjuResults nju={nju}/> },
        { id: "swiat", label: "Świat i tajemnice", icon: Globe, page: <NjuWorld nju={nju}/> },
        { id: "zasady", label: "Zasady", icon: BookOpen, page: <NjuRules nju={nju}/> },
        { id: "koszty", label: "Koszty", icon: Wallet, page: <NjuCosts /> },
        { id: "grafiki", label: "Grafiki", icon: ImageIcon, page: <NjuGraphics nju={nju}/> },
        { id: "plan", label: "Planer filmów", icon: CalendarDays, page: <YouTubeStudioPage embedded/> },
        { id: "youtube", label: "Kanał YouTube", icon: PlaySquare, page: <YouTubeChannelPage /> },
    ];
    const episodes = new Set(nju.films.map((film) => film.odcinek)).size;
    const published = nju.films.filter((film) => film.jezyk === "EN" && /opublikowan/.test(film.status)).length;
    const shorts = nju.rolki.filter((item) => /opublikowan/.test(item.status)).length;
    const open = tasks.filter((task) => !task.completedAt).length;
    const subs = yt.data?.channel?.subscribers;
    return <div className="page workspace-page amazon-page nju-shell" style={{ "--mk": "#ff3b30" } as CSSProperties}>
    <header className="amazon-hero nju-hero">
      <div className="amazon-hero-brand"><span className="amazon-logo-box nju-logo"><PlaySquare size={34}/></span><div><small>Kanały faceless · YouTube</small><h2>Not Just Us</h2><p>Serial „Year 2287”: odcinki EN i PL, rolki, wyniki, świat serialu i zadania — wszystko o kanale w jednym miejscu.</p></div></div>
      <div className="amazon-hero-stats">
        <button onClick={() => setTab("odcinki")}><b className="is-green">{published}/{episodes}</b><span>odcinki opublikowane</span></button>
        <button onClick={() => setTab("rolki")}><b className="is-orange">{shorts}/{nju.rolki.length}</b><span>rolki opublikowane</span></button>
        <button onClick={() => setTab("todo")}><b>{open}</b><span>do zrobienia</span></button>
        <button onClick={() => setTab("youtube")}><b>{typeof subs === "number" ? subs.toLocaleString("pl-PL") : "—"}</b><span>subskrypcje</span></button>
      </div>
    </header>
    <div className="tab-rows"><TabStrip active={tab}>{tabs.map((item) => { const Icon = item.icon; return <button key={item.id} className={tab === item.id ? "selected" : ""} onClick={() => setTab(item.id)}><Icon size={13}/>{item.label}</button>; })}</TabStrip></div>
    {tabs.find((item) => item.id === tab)?.page}
  </div>;
}
export function FirmaYouTubePage() {
    const [tab, setTab] = useState<"todo" | "filmy" | "shortsy">("todo");
    const tabs = [{ id: "todo", label: "To do", icon: ListTodo }, { id: "filmy", label: "Filmy", icon: PlaySquare }, { id: "shortsy", label: "Shortsy", icon: Smartphone }] as const;
    return <div className="page workspace-page amazon-page" style={{ "--mk": "#ff5c5c" } as CSSProperties}>
    <div className="tab-rows"><TabStrip active={tab}>{tabs.map((item) => { const Icon = item.icon; return <button key={item.id} className={tab === item.id ? "selected" : ""} onClick={() => setTab(item.id)}><Icon size={13}/>{item.label}</button>; })}</TabStrip></div>
    {tab === "todo" && <TaskBoard area="youtube"/>}
    {tab === "filmy" && <YouTubeStudioPage embedded storageKey="firmayt:filmy" title="Filmy — YouTube Firma"/>}
    {tab === "shortsy" && <YouTubeStudioPage embedded storageKey="firmayt:shortsy" title="Shortsy — YouTube Firma" addLabel="Dodaj shorta"/>}
  </div>;
}
