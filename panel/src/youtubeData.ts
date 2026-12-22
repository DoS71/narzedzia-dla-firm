import { useContext, useEffect, useState } from "react";
import { api, ChannelContext, DataScopeContext } from "./store";
export type YtWindow = {
    until: string;
    complete: boolean;
    views: number;
    minutesWatched: number;
    averageViewDuration: number;
    likes: number;
    comments: number;
    subscribersGained: number;
} | null;
export type YtVideo = {
    id: string;
    title: string;
    publishedAt: string;
    thumbnail: string;
    duration: number;
    privacy: string;
    publishAt: string | null;
    views: number;
    likes: number;
    comments: number;
    url: string;
    w7: YtWindow;
    w28: YtWindow;
};
export type YtComment = {
    id: string;
    videoId: string;
    videoTitle: string;
    author: string;
    text: string;
    publishedAt: string;
    likes: number;
    replies: number;
    url: string;
};
export type YtChannel = {
    id: string;
    title: string;
    thumbnail: string;
    subscribers: number | null;
    views: number;
    videos: number;
    url: string;
};
export type YtStatus = {
    configured: boolean;
    connected: boolean;
    needsReconnect: boolean;
    analyticsGranted: boolean;
    clientId: string | null;
    redirectUri: string;
    connectedAt: string | null;
    lastSync: string | null;
    lastError: {
        at: string;
        message: string;
    } | null;
    channel: YtChannel | null;
};
export type YtData = {
    syncedAt: string | null;
    channel: YtChannel | null;
    videos: YtVideo[];
    comments: YtComment[];
    analyticsError?: string | null;
    commentsError?: string | null;
};
export const formatNumber = (value: number) => value.toLocaleString("pl-PL");
export const formatClock = (seconds: number) => {
    const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = Math.round(seconds % 60);
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
};
export function youtubeVideoId(link: string): string | null {
    const text = link.trim();
    if (/^[\w-]{11}$/.test(text))
        return text;
    return text.match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/)?.[1] ?? null;
}
export function demoYouTubeData(): YtData {
    const now = Date.now();
    const at = (days: number) => new Date(now - days * 86400000).toISOString();
    const day = (days: number) => at(days).slice(0, 10);
    const stats = (until: number, complete: boolean, views: number, averageViewDuration: number, likes: number, comments: number, subscribersGained: number): YtWindow => ({ until: day(until), complete, views, minutesWatched: Math.round((views * averageViewDuration) / 60), averageViewDuration, likes, comments, subscribersGained });
    const video = (id: string, title: string, days: number, duration: number, views: number, likes: number, comments: number, w7: YtWindow, w28: YtWindow): YtVideo => ({ id, title, publishedAt: at(days), thumbnail: "", duration, privacy: "public", publishAt: null, views, likes, comments, url: `https://www.youtube.com/watch?v=${id}`, w7, w28 });
    const videos = [
        video("DEMOpanelOS", "Cała firma w 1 panelu — pokazuję swój panel OS", 3, 548, 412, 38, 12, stats(2, false, 380, 251, 35, 11, 17), stats(2, false, 380, 251, 35, 11, 17)),
        video("DEMOagentBK", "Agent AI odpowiada klientom sklepu — jak to działa", 12, 736, 1840, 121, 34, stats(6, true, 1320, 262, 94, 27, 41), stats(2, false, 1790, 255, 118, 33, 52)),
        video("DEMOsklep01", "Sklep internetowy w tydzień — od zera do pierwszego zamówienia", 35, 912, 3260, 204, 51, stats(29, true, 1480, 238, 102, 29, 38), stats(8, true, 2950, 241, 188, 47, 76)),
        { ...video("DEMOkalkul1", "Kalkulator wyceny w arkuszu — szablon do pobrania", 0, 604, 0, 0, 0, null, null), privacy: "private", publishAt: at(-2) },
    ];
    const comment = (id: string, videoId: string, author: string, text: string, days: number, likes: number, replies: number): YtComment => ({ id, videoId, videoTitle: videos.find((item) => item.id === videoId)?.title ?? "", author, text, publishedAt: at(days), likes, replies, url: `https://www.youtube.com/watch?v=${videoId}&lc=${id}` });
    return {
        syncedAt: at(0),
        channel: { id: "demo", title: "Dawid Szolc", thumbnail: "", subscribers: 1240, views: 5512, videos: 4, url: "https://www.youtube.com/" },
        videos,
        comments: [
            comment("demo-c1", "DEMOpanelOS", "Marta K.", "Świetny pomysł z kartą odcinka — też chcę tak planować filmy.", 1, 6, 1),
            comment("demo-c2", "DEMOpanelOS", "Tomasz", "Ile czasu zajęło zbudowanie takiego panelu?", 2, 3, 0),
            comment("demo-c3", "DEMOagentBK", "Ola", "Czy agent odpowiada też w weekendy?", 5, 4, 1),
            comment("demo-c4", "DEMOsklep01", "Piotr W.", "Dzięki za szablon, działa od pierwszego dnia!", 20, 9, 0),
        ],
        analyticsError: null,
        commentsError: null,
    };
}
export const ytParams = (kanal: string) => (kanal ? { kanal } : undefined);
export const fetchYouTubeData = (kanal = "") => api<YtData>("yt_data", "GET", undefined, ytParams(kanal));
export function useYouTubeData(): {
    data: YtData | null;
    error: string;
    demo: boolean;
} {
    const demo = useContext(DataScopeContext) === "demo";
    const kanal = useContext(ChannelContext);
    const [demoData] = useState(() => (demo ? demoYouTubeData() : null));
    const [live, setLive] = useState<{
        data: YtData | null;
        error: string;
    }>({ data: null, error: import.meta.env.DEV ? "W wersji lokalnej nie ma serwera PHP, więc danych z YouTube nie ma." : "" });
    useEffect(() => {
        if (demo || import.meta.env.DEV)
            return;
        let alive = true;
        fetchYouTubeData(kanal)
            .then((data) => alive && setLive({ data, error: "" }))
            .catch((reason) => alive && setLive({ data: null, error: reason instanceof Error ? reason.message : "Nie udało się pobrać danych z YouTube." }));
        return () => { alive = false; };
    }, [demo, kanal]);
    return demo ? { data: demoData, error: "", demo } : { ...live, demo };
}
