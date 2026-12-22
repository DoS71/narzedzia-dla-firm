import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { loadDeckBytes, type DeckFile } from "./deckFiles";
async function openPdf(bytes: Uint8Array): Promise<PDFDocumentProxy> {
    const pdfjs = await import("pdfjs-dist");
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    return pdfjs.getDocument({ data: bytes }).promise;
}
export default function PresentationViewer({ title, source, onClose }: {
    title: string;
    source: DeckFile | string;
    onClose: () => void;
}) {
    const box = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
    const [page, setPage] = useState(1);
    const [error, setError] = useState("");
    const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
    useEffect(() => {
        let alive = true;
        loadDeckBytes(source).then(openPdf).then((doc) => { if (alive)
            setPdf(doc); }).catch(() => { if (alive)
            setError("Nie udało się otworzyć pliku. Wgraj go jeszcze raz jako PDF."); });
        return () => { alive = false; };
    }, [source]);
    useEffect(() => () => { void pdf?.destroy(); }, [pdf]);
    const pages = pdf?.numPages ?? 0;
    const go = useCallback((step: number) => setPage((current) => Math.min(Math.max(current + step, 1), Math.max(pages, 1))), [pages]);
    const close = useCallback(() => { if (document.fullscreenElement)
        void document.exitFullscreen().catch(() => undefined); onClose(); }, [onClose]);
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(event.key)) {
                event.preventDefault();
                go(1);
            }
            else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(event.key)) {
                event.preventDefault();
                go(-1);
            }
            else if (event.key === "Home")
                setPage(1);
            else if (event.key === "End")
                setPage(Math.max(pages, 1));
            else if (event.key === "Escape" && !document.fullscreenElement)
                close();
        };
        const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
        window.addEventListener("keydown", onKey);
        window.addEventListener("resize", onResize);
        return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("resize", onResize); };
    }, [go, close, pages]);
    useEffect(() => {
        if (!pdf || !canvas.current)
            return;
        let task: {
            cancel: () => void;
        } | null = null;
        let alive = true;
        void pdf.getPage(page).then((current) => {
            if (!alive || !canvas.current)
                return;
            const base = current.getViewport({ scale: 1 });
            const fit = Math.min((size.width - 32) / base.width, (size.height - 76) / base.height);
            const ratio = window.devicePixelRatio || 1;
            const viewport = current.getViewport({ scale: fit * ratio });
            const element = canvas.current;
            element.width = viewport.width;
            element.height = viewport.height;
            element.style.width = `${viewport.width / ratio}px`;
            element.style.height = `${viewport.height / ratio}px`;
            const context = element.getContext("2d");
            if (!context)
                return;
            const render = current.render({ canvasContext: context, viewport });
            task = render;
            render.promise.catch(() => undefined);
        });
        return () => { alive = false; task?.cancel(); };
    }, [pdf, page, size]);
    const fullscreen = () => { if (document.fullscreenElement)
        void document.exitFullscreen();
    else
        void box.current?.requestFullscreen().catch(() => undefined); };
    return <div className="deck-show" ref={box} role="dialog" aria-label={`Prezentacja: ${title}`}>
    <div className="deck-show-stage" onClick={(event) => go(event.clientX < window.innerWidth / 3 ? -1 : 1)}>
      {error ? <p className="deck-show-msg">{error}</p> : pdf ? <canvas ref={canvas}/> : <p className="deck-show-msg">Wczytuję prezentację…</p>}
    </div>
    <div className="deck-show-bar">
      <strong>{title}</strong>
      <button className="icon-button" onClick={() => go(-1)} disabled={page <= 1} aria-label="Poprzedni slajd"><ChevronLeft size={18}/></button>
      <span>{pages ? `${page} / ${pages}` : "–"}</span>
      <button className="icon-button" onClick={() => go(1)} disabled={page >= pages} aria-label="Następny slajd"><ChevronRight size={18}/></button>
      <button className="icon-button" onClick={fullscreen} aria-label="Pełny ekran"><Maximize2 size={16}/></button>
      <button className="icon-button" onClick={close} aria-label="Zamknij pokaz"><X size={18}/></button>
    </div>
  </div>;
}
