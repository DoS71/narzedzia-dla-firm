import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { CircleCheck, Copy, TriangleAlert, X } from "lucide-react";
import QRCode from "qrcode";
import { nazwaKanalu } from "./api";

// ── komunikaty w rogu ekranu ───────────────────────────────────────────
type Toast = { id: number; typ: "ok" | "error"; tekst: string };
const ToastCtx = createContext<(typ: Toast["typ"], tekst: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const pokaz = useCallback((typ: Toast["typ"], tekst: string) => {
    window.clearTimeout(timer.current);
    setToast({ id: Date.now(), typ, tekst });
    timer.current = window.setTimeout(() => setToast(null), typ === "error" ? 9000 : 4000);
  }, []);
  return (
    <ToastCtx.Provider value={pokaz}>
      {children}
      {toast && (
        <div className={`toast ${toast.typ}`} role="status" key={toast.id}>
          {toast.typ === "ok" ? <CircleCheck size={18} /> : <TriangleAlert size={18} />}
          <span className="grow">{toast.tekst}</span>
          <button className="btn ghost small icon" onClick={() => setToast(null)} aria-label="Zamknij"><X size={14} /></button>
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export function Modal({ tytul, children, onClose }: { tytul: string; children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={tytul}>
        <h3>{tytul}</h3>
        {children}
      </div>
    </div>
  );
}

export const Kanal = ({ kanal }: { kanal: string }) => <span className={`kanal ${kanal}`}>{nazwaKanalu(kanal)}</span>;

export const inicjal = (nazwa?: string | null) => (nazwa ? nazwa.trim()[0]?.toUpperCase() ?? "?" : "?");

export function useInterval(fn: () => void, ms: number) {
  const ref = useRef(fn);
  useEffect(() => { ref.current = fn; }, [fn]);
  useEffect(() => {
    const id = window.setInterval(() => { if (!document.hidden) ref.current(); }, ms);
    return () => window.clearInterval(id);
  }, [ms]);
}

export function KopiujPole({ wartosc, etykieta }: { wartosc: string; etykieta?: string }) {
  const toast = useToast();
  return (
    <div className="copy-row">
      <input className="input" readOnly value={wartosc} aria-label={etykieta} onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="btn" onClick={() => navigator.clipboard?.writeText(wartosc).then(() => toast("ok", "Skopiowano."), () => toast("error", "Nie udało się skopiować — zaznacz i skopiuj ręcznie."))}>
        <Copy size={15} /> Kopiuj
      </button>
    </div>
  );
}

export function KodQr({ tekst }: { tekst: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => { QRCode.toDataURL(tekst, { margin: 0, width: 336, errorCorrectionLevel: "M" }).then(setSrc, () => setSrc("")); }, [tekst]);
  return <div className="qr">{src ? <img src={src} alt="Kod QR do aplikacji Authenticator" /> : <span className="muted">…</span>}</div>;
}
