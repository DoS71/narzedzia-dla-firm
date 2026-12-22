import { Link } from "react-router-dom";
import { ArrowDownToLine, PlaySquare, RefreshCw } from "lucide-react";
import { formatClock, formatNumber, useYouTubeData, youtubeVideoId, type YtWindow } from "./youtubeData";
import "./youtube.css";
const windowText = (value: YtWindow) => (value ? <>{formatNumber(value.views)} wyśw. · śr. {formatClock(value.averageViewDuration)}{!value.complete && <em> w toku</em>}</> : "—");
export function EpisodeYouTubeResults({ link, onFill }: {
    link: string;
    onFill: (w7: YtWindow, w28: YtWindow) => void;
}) {
    const { data, error, demo } = useYouTubeData();
    const id = youtubeVideoId(link);
    const video = id ? data?.videos.find((item) => item.id === id) ?? null : null;
    if (!video) {
        const message = !link.trim() ? "Wpisz link YouTube w sekcji „Publikacja” — wyniki z kanału pojawią się tu same."
            : !id ? "Nie rozpoznaję linku do filmu na YouTube."
                : error ? `Brak danych z kanału: ${error}`
                    : !data ? "Sprawdzam dane z kanału…"
                        : "Tego filmu nie ma jeszcze w danych kanału — zsynchronizuj go w „YouTube · kanał”.";
        return <div className="episode-yt is-empty"><PlaySquare size={15}/><span>{message}</span>{id && data && <Link to="/youtube-kanal" className="secondary-button compact-button"><RefreshCw size={13}/>YouTube · kanał</Link>}</div>;
    }
    return <div className="episode-yt">
    <div className="episode-yt-head">
      <PlaySquare size={15}/><strong>Z YouTube</strong>{demo && <span className="yt-demo-tag">dane pokazowe</span>}
      {data?.syncedAt && <small>synchronizacja {new Date(data.syncedAt).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small>}
    </div>
    <div className="episode-yt-grid">
      <div><span>Teraz</span><b>{formatNumber(video.views)} wyśw.</b><small>{formatNumber(video.likes)} polubień · {formatNumber(video.comments)} komentarzy</small></div>
      <div><span>Pierwsze 7 dni</span><b>{windowText(video.w7)}</b>{video.w7 && <small>+{formatNumber(video.w7.subscribersGained)} subskrypcji · {formatNumber(video.w7.likes)} polubień</small>}</div>
      <div><span>Pierwsze 28 dni</span><b>{windowText(video.w28)}</b>{video.w28 && <small>+{formatNumber(video.w28.subscribersGained)} subskrypcji · {formatNumber(video.w28.likes)} polubień</small>}</div>
    </div>
    <button type="button" className="secondary-button compact-button" disabled={!video.w7 && !video.w28} onClick={() => onFill(video.w7, video.w28)}><ArrowDownToLine size={13}/>Wpisz do tabeli</button>
  </div>;
}
