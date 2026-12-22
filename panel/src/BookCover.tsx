import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Check, Headphones, ImageUp, RotateCcw, X, ZoomIn } from "lucide-react";
import { useStoredState } from "./store";
const coverEvent = "dos-os:book-cover";
const OUT_W = 300, OUT_H = 450, FRAME_W = 240, FRAME_H = 360;
function useCover(bookId: string): [
    string,
    (value: string) => void
] {
    const [cover, setCover] = useStoredState<string>(`books:cover:${bookId}`, "");
    const [live, setLive] = useState<string | null>(null);
    useEffect(() => {
        const onChange = (event: Event) => { const detail = (event as CustomEvent<{
            id: string;
            value: string;
        }>).detail; if (detail.id === bookId)
            setLive(detail.value); };
        window.addEventListener(coverEvent, onChange);
        return () => window.removeEventListener(coverEvent, onChange);
    }, [bookId]);
    const update = (value: string) => { setCover(value); setLive(value); window.dispatchEvent(new CustomEvent(coverEvent, { detail: { id: bookId, value } })); };
    return [live ?? cover, update];
}
const hueOf = (text: string) => [...text].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 7);
const initials = (title: string) => title.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]?.toUpperCase()).join("");
export function BookCoverImage({ bookId, title, audiobook, className = "book-cover", onClick }: {
    bookId: string;
    title: string;
    audiobook?: boolean;
    className?: string;
    onClick?: () => void;
}) {
    const [cover] = useCover(bookId);
    const hue = hueOf(title);
    const style = cover ? { backgroundImage: `url(${cover})`, backgroundSize: "cover", backgroundPosition: "center" } : { background: `linear-gradient(150deg, hsl(${hue} 55% 42%), hsl(${(hue + 40) % 360} 60% 22%))` };
    return <button type="button" className={`${className} ${cover ? "has-image" : ""}`} style={style} onClick={onClick} aria-label={`Otwórz ${title}`}>{!cover && <span>{initials(title)}</span>}{audiobook && <Headphones size={13}/>}</button>;
}
export function CoverCropper({ file, onCancel, onSave }: {
    file: File;
    onCancel: () => void;
    onSave: (dataUrl: string) => void;
}) {
    const [image, setImage] = useState<HTMLImageElement | null>(null);
    const [error, setError] = useState("");
    const [zoom, setZoom] = useState(1);
    const [pos, setPos] = useState({ x: 0, y: 0 });
    const drag = useRef<{
        startX: number;
        startY: number;
        x: number;
        y: number;
    } | null>(null);
    useEffect(() => {
        let cancelled = false;
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => { if (cancelled)
            return; setImage(img); const base = Math.max(FRAME_W / img.naturalWidth, FRAME_H / img.naturalHeight); setPos({ x: (FRAME_W - img.naturalWidth * base) / 2, y: (FRAME_H - img.naturalHeight * base) / 2 }); };
        img.onerror = () => !cancelled && setError("Tego pliku nie da się otworzyć w przeglądarce. Wybierz JPG, PNG albo WebP (zdjęcia HEIC z iPhone'a najpierw wyślij jako JPG).");
        img.src = url;
        return () => { cancelled = true; URL.revokeObjectURL(url); };
    }, [file]);
    const base = image ? Math.max(FRAME_W / image.naturalWidth, FRAME_H / image.naturalHeight) : 1;
    const scale = base * zoom;
    const width = (image?.naturalWidth ?? 0) * scale;
    const height = (image?.naturalHeight ?? 0) * scale;
    const clamp = (x: number, y: number, w = width, h = height) => ({ x: Math.min(0, Math.max(FRAME_W - w, x)), y: Math.min(0, Math.max(FRAME_H - h, y)) });
    const setZoomAround = (next: number) => {
        if (!image)
            return;
        const value = Math.min(5, Math.max(1, next));
        const nextScale = base * value;
        const cx = (FRAME_W / 2 - pos.x) / scale, cy = (FRAME_H / 2 - pos.y) / scale;
        setZoom(value);
        setPos(clamp(FRAME_W / 2 - cx * nextScale, FRAME_H / 2 - cy * nextScale, image.naturalWidth * nextScale, image.naturalHeight * nextScale));
    };
    const down = (event: ReactPointerEvent) => { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); drag.current = { startX: event.clientX, startY: event.clientY, ...pos }; };
    const move = (event: ReactPointerEvent) => { if (drag.current)
        setPos(clamp(drag.current.x + event.clientX - drag.current.startX, drag.current.y + event.clientY - drag.current.startY)); };
    const save = () => {
        if (!image)
            return;
        const canvas = document.createElement("canvas");
        canvas.width = OUT_W;
        canvas.height = OUT_H;
        const context = canvas.getContext("2d");
        if (!context)
            return;
        context.imageSmoothingQuality = "high";
        context.drawImage(image, -pos.x / scale, -pos.y / scale, FRAME_W / scale, FRAME_H / scale, 0, 0, OUT_W, OUT_H);
        onSave(canvas.toDataURL("image/jpeg", 0.85));
    };
    return <div className="modal-layer" onMouseDown={onCancel}><div className="form-modal cover-cropper" onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3>Kadrowanie okładki</h3><button type="button" onClick={onCancel} aria-label="Zamknij"><X size={18}/></button></div>
    {error ? <p className="studio-missing">{error}</p> : <>
      <p className="tiny-note">Przesuń zdjęcie tak, żeby okładka wypełniła ramkę. Przybliżaj suwakiem albo kółkiem myszy.</p>
      <div className="cover-frame" style={{ width: FRAME_W, height: FRAME_H }} onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onWheel={(event) => setZoomAround(zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08))}>
        {image && <img src={image.src} alt="" draggable={false} style={{ width, height, transform: `translate(${pos.x}px, ${pos.y}px)` }}/>}
      </div>
      <label className="cover-zoom"><ZoomIn size={14}/><input type="range" min="1" max="5" step="0.01" value={zoom} onChange={(event) => setZoomAround(Number(event.target.value))}/><button type="button" className="mini-link" onClick={() => { setZoom(1); if (image)
            setPos({ x: (FRAME_W - image.naturalWidth * base) / 2, y: (FRAME_H - image.naturalHeight * base) / 2 }); }}><RotateCcw size={12}/>od nowa</button></label>
    </>}
    <div className="form-actions"><button type="button" className="secondary-button" onClick={onCancel}>Anuluj</button><button type="button" className="primary-button" disabled={!image} onClick={save}><Check size={15}/>Zapisz okładkę</button></div>
  </div></div>;
}
export function CoverPicker({ bookId }: {
    bookId: string;
}) {
    const [cover, setCover] = useCover(bookId);
    const [file, setFile] = useState<File | null>(null);
    const input = useRef<HTMLInputElement>(null);
    return <>
    <button type="button" className="secondary-button compact-button" onClick={() => input.current?.click()}><ImageUp size={13}/>{cover ? "Zmień okładkę" : "Dodaj okładkę"}</button>
    {cover && <button type="button" className="mini-link" onClick={() => { if (window.confirm("Usunąć zdjęcie okładki?"))
        setCover(""); }}>usuń zdjęcie</button>}
    <input ref={input} type="file" accept="image/*" hidden onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ""; if (picked)
        setFile(picked); }}/>
    {file && <CoverCropper file={file} onCancel={() => setFile(null)} onSave={(dataUrl) => { setCover(dataUrl); setFile(null); }}/>}
  </>;
}
