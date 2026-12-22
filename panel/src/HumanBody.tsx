import { useMemo, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { Check, MapPin, Pencil, Trash2, X } from "lucide-react";
import { isoDate, newId, useStoredState } from "./store";
export type Layer = "skora" | "miesnie" | "naczynia" | "nerwy" | "narzady" | "kosci";
type Side = "przod" | "tyl";
type PinStatus = "do-leczenia" | "w-trakcie" | "wyleczone" | "obserwacja";
type Pin = {
    id: string;
    layer: Layer;
    side: Side;
    x: number;
    y: number;
    region: string;
    title: string;
    status: PinStatus;
    note?: string;
    date: string;
};
const layers: {
    id: Layer;
    label: string;
    hint: string;
}[] = [
    { id: "skora", label: "Skóra", hint: "powierzchnia ciała" }, { id: "miesnie", label: "Mięśnie", hint: "grupy mięśni" },
    { id: "naczynia", label: "Naczynia", hint: "tętnice i żyły" }, { id: "nerwy", label: "Nerwy", hint: "rdzeń i nerwy" },
    { id: "narzady", label: "Narządy", hint: "organy wewnętrzne" }, { id: "kosci", label: "Kości", hint: "szkielet" },
];
const pinStatuses: Record<PinStatus, {
    label: string;
    color: string;
}> = {
    "do-leczenia": { label: "Do leczenia", color: "#f08a8f" }, "w-trakcie": { label: "W trakcie leczenia", color: "#ff9900" },
    obserwacja: { label: "Do obserwacji", color: "#5ec8d8" }, wyleczone: { label: "Wyleczone", color: "#66d39a" },
};
type Part = {
    d: string;
    name: string;
    fill?: string;
    stroke?: string;
    mirror?: boolean;
    hollow?: boolean;
    line?: number;
};
const swapSide = (name: string) => name.replace(/\blew(y|e|a|ego|ej)\b/g, "praw$1");
const ellipse = (cx: number, cy: number, rx: number, ry: number) => `M ${cx - rx} ${cy} a ${rx} ${ry} 0 1 0 ${rx * 2} 0 a ${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;
const rect = (x: number, y: number, w: number, h: number, r = 6) => `M ${x + r} ${y} h ${w - 2 * r} q ${r} 0 ${r} ${r} v ${h - 2 * r} q 0 ${r} ${-r} ${r} h ${-(w - 2 * r)} q ${-r} 0 ${-r} ${-r} v ${-(h - 2 * r)} q 0 ${-r} ${r} ${-r} Z`;
const silhouette = (side: Side): Part[] => [
    { d: ellipse(150, 58, 34, 42), name: side === "przod" ? "Głowa — twarz" : "Głowa — tył" },
    { d: rect(134, 94, 32, 26, 6), name: side === "przod" ? "Szyja" : "Kark" },
    { d: "M98 122 Q150 108 202 122 L196 250 L104 250 Z", name: side === "przod" ? "Klatka piersiowa" : "Plecy — góra" },
    { d: "M104 250 L196 250 L194 320 L106 320 Z", name: side === "przod" ? "Brzuch" : "Lędźwie" },
    { d: "M106 320 L194 320 Q200 362 186 374 L150 384 L114 374 Q100 362 106 320 Z", name: side === "przod" ? "Pachwiny / podbrzusze" : "Pośladki" },
    { d: ellipse(97, 132, 21, 21), name: "Bark lewy", mirror: true },
    { d: "M78 136 L106 144 L98 256 L70 250 Z", name: "Ramię lewe", mirror: true },
    { d: "M70 250 L98 256 L92 362 L64 356 Z", name: "Przedramię lewe", mirror: true },
    { d: ellipse(76, 388, 14, 27), name: "Dłoń lewa", mirror: true },
    { d: "M108 362 L150 376 L146 516 L112 516 Z", name: "Udo lewe", mirror: true },
    { d: ellipse(129, 530, 19, 17), name: "Kolano lewe", mirror: true },
    { d: "M112 542 L146 542 L141 662 L118 662 Z", name: side === "przod" ? "Podudzie lewe" : "Łydka lewa", mirror: true },
    { d: ellipse(130, 678, 20, 11), name: "Stopa lewa", mirror: true },
];
const muscles = (side: Side): Part[] => side === "przod" ? [
    { d: ellipse(150, 58, 30, 38), name: "Mięśnie twarzy", fill: "#c4565f" },
    { d: "M136 96 L150 120 L164 96 L166 120 L134 120 Z", name: "Mięśnie szyi", fill: "#b54852" },
    { d: ellipse(97, 132, 19, 19), name: "Mięsień naramienny lewy", fill: "#c95a63", mirror: true },
    { d: "M110 128 Q130 120 148 130 L148 176 Q124 182 106 166 Z", name: "Mięsień piersiowy lewy", fill: "#cf5f68", mirror: true },
    ...[0, 1, 2].map((row): Part => ({ d: rect(130, 186 + row * 38, 18, 32, 5), name: "Mięśnie proste brzucha", fill: "#d46a72", mirror: true })),
    { d: "M106 182 L126 186 L126 300 L108 304 Z", name: "Mięśnie skośne brzucha (lewe)", fill: "#bd505a", mirror: true },
    { d: "M82 146 L104 152 L98 248 L74 244 Z", name: "Biceps lewy", fill: "#cc5c66", mirror: true },
    { d: "M72 254 L96 258 L91 358 L66 352 Z", name: "Mięśnie przedramienia lewego", fill: "#c2545e", mirror: true },
    { d: "M112 370 L148 382 L144 512 L116 512 Z", name: "Mięsień czworogłowy uda lewego", fill: "#cf5f68", mirror: true },
    { d: "M138 384 L150 380 L150 470 L144 470 Z", name: "Przywodziciele uda lewego", fill: "#b04650", mirror: true },
    { d: "M116 546 L132 546 L130 656 L120 656 Z", name: "Mięsień piszczelowy przedni lewy", fill: "#cc5c66", mirror: true },
] : [
    { d: "M112 108 L188 108 L172 160 L150 236 L128 160 Z", name: "Mięsień czworoboczny (kaptur)", fill: "#cf5f68" },
    { d: ellipse(97, 132, 19, 19), name: "Mięsień naramienny lewy (tył)", fill: "#c95a63", mirror: true },
    { d: "M104 152 L140 182 L142 282 L110 262 Z", name: "Mięsień najszerszy grzbietu lewy", fill: "#c4565f", mirror: true },
    { d: rect(136, 250, 13, 66, 5), name: "Mięśnie przykręgosłupowe (lędźwie)", fill: "#d46a72", mirror: true },
    { d: ellipse(128, 350, 24, 26), name: "Pośladek lewy", fill: "#cf5f68", mirror: true },
    { d: "M82 146 L104 152 L98 248 L74 244 Z", name: "Triceps lewy", fill: "#cc5c66", mirror: true },
    { d: "M72 254 L96 258 L91 358 L66 352 Z", name: "Mięśnie przedramienia lewego (tył)", fill: "#c2545e", mirror: true },
    { d: "M112 384 L148 392 L144 512 L116 512 Z", name: "Mięsień dwugłowy uda lewego", fill: "#cf5f68", mirror: true },
    { d: ellipse(130, 586, 15, 38), name: "Łydka lewa (mięsień brzuchaty)", fill: "#d46a72", mirror: true },
    { d: rect(124, 626, 12, 40, 5), name: "Ścięgno Achillesa lewe", fill: "#e6b4a0", mirror: true },
];
const artery = "#e5484d", vein = "#4c7bf2";
const vessels: Part[] = [
    { d: "M130 172 Q146 158 160 172 Q164 196 146 214 Q128 200 130 172 Z", name: "Serce", fill: "#e2475a" },
    { d: "M150 172 Q150 140 158 136 Q168 134 160 156 L154 322", name: "Aorta", fill: artery, line: 5 },
    { d: "M160 112 L162 170 M160 214 L160 322", name: "Żyła główna", fill: vein, line: 5 },
    { d: "M144 140 L141 96 L138 70", name: "Tętnica szyjna lewa", fill: artery, line: 3.5, mirror: true },
    { d: "M136 140 L134 96 L130 72", name: "Żyła szyjna lewa", fill: vein, line: 3.5, mirror: true },
    { d: "M148 140 Q112 130 98 142 L89 250 L80 358 L76 392", name: "Tętnica ramienna i promieniowa lewa", fill: artery, line: 3.5, mirror: true },
    { d: "M140 146 Q108 140 94 150 L84 252 L72 356 L70 384", name: "Żyła odłokciowa lewa", fill: vein, line: 3, mirror: true },
    { d: "M152 322 L136 344 L133 520 L127 652 L126 680", name: "Tętnica udowa lewa", fill: artery, line: 4, mirror: true },
    { d: "M148 334 L141 362 L140 520 L136 650 L132 684", name: "Żyła odpiszczelowa lewa", fill: vein, line: 3, mirror: true },
    { d: "M154 268 L124 270", name: "Tętnica nerkowa lewa", fill: artery, line: 3, mirror: true },
];
const nerve = "#f2c94c";
const nerves: Part[] = [
    { d: ellipse(150, 50, 27, 25), name: "Mózg", fill: "#e59bb4" },
    { d: "M150 76 L150 330", name: "Rdzeń kręgowy", fill: nerve, line: 5 },
    { d: "M150 124 Q116 128 102 144 L94 252 L86 360 L80 396", name: "Nerw pośrodkowy lewy (splot ramienny)", fill: nerve, line: 3, mirror: true },
    { d: "M104 150 L98 254 L90 360 L86 392", name: "Nerw łokciowy lewy", fill: "#e8b84a", line: 2.5, mirror: true },
    ...[0, 1, 2, 3, 4].map((index): Part => ({ d: `M150 ${150 + index * 20} Q128 ${146 + index * 20} 112 ${160 + index * 21}`, name: "Nerwy międzyżebrowe lewe", fill: "#d9b64a", line: 2, mirror: true })),
    { d: "M150 330 L132 356 L128 512", name: "Nerw kulszowy lewy", fill: nerve, line: 4, mirror: true },
    { d: "M128 512 L126 660 L128 686", name: "Nerw piszczelowy lewy", fill: nerve, line: 3, mirror: true },
    { d: "M128 516 L118 548 L120 660", name: "Nerw strzałkowy lewy", fill: "#e8b84a", line: 2.5, mirror: true },
    { d: "M146 300 L128 330 L124 360", name: "Nerw udowy lewy", fill: "#e8b84a", line: 2.5, mirror: true },
];
const organs: Part[] = [
    { d: ellipse(150, 50, 27, 25), name: "Mózg", fill: "#e59bb4" },
    { d: rect(140, 108, 20, 10, 4), name: "Tarczyca", fill: "#c78bd6" },
    { d: "M112 138 Q128 124 146 136 L144 228 Q122 236 108 214 Z", name: "Płuco lewe", fill: "#e7a0a4", mirror: true },
    { d: "M130 172 Q146 158 160 172 Q164 196 146 214 Q128 200 130 172 Z", name: "Serce", fill: "#e2475a" },
    { d: "M150 214 Q186 204 192 226 Q190 262 160 258 Q150 240 150 214 Z", name: "Wątroba", fill: "#a8563f" },
    { d: ellipse(176, 260, 7, 8), name: "Woreczek żółciowy", fill: "#7fb069" },
    { d: "M112 226 Q132 214 146 232 Q144 260 124 262 Q110 252 112 226 Z", name: "Żołądek", fill: "#e8a079" },
    { d: ellipse(106, 236, 7, 14), name: "Śledziona", fill: "#9b4a6b" },
    { d: rect(124, 262, 46, 9, 4), name: "Trzustka", fill: "#e9c46a" },
    { d: ellipse(122, 270, 8, 14), name: "Nerka lewa", fill: "#b5545c", mirror: true },
    { d: "M114 280 h72 v62 h-72 Z M128 292 v40 h44 v-40 Z", name: "Jelito grube", fill: "#c9906d", hollow: true },
    { d: ellipse(150, 310, 26, 22), name: "Jelito cienkie", fill: "#e3b08b" },
    { d: ellipse(150, 356, 13, 10), name: "Pęcherz moczowy", fill: "#e9d27a" },
];
const bones = (side: Side): Part[] => [
    { d: ellipse(150, 52, 30, 34), name: "Czaszka", fill: "#ece4d2" },
    ...(side === "przod" ? [{ d: "M128 74 Q150 104 172 74 L170 88 Q150 112 130 88 Z", name: "Żuchwa", fill: "#e0d6c0" }] : []),
    { d: rect(144, 92, 12, 34, 4), name: "Kręgosłup szyjny", fill: "#d9cfb8" },
    { d: "M146 126 Q120 118 96 126 L98 132 Q122 126 146 132 Z", name: "Obojczyk lewy", fill: "#ece4d2", mirror: true },
    ...(side === "przod"
        ? [{ d: rect(144, 132, 12, 76, 5), name: "Mostek", fill: "#ece4d2" },
            ...[0, 1, 2, 3, 4, 5].map((index): Part => ({ d: `M144 ${140 + index * 14} Q112 ${136 + index * 14} 106 ${158 + index * 15} L110 ${162 + index * 15} Q118 ${144 + index * 14} 144 ${148 + index * 14} Z`, name: "Żebra lewe", fill: "#e4dac6", mirror: true }))]
        : [{ d: "M104 140 L138 146 L132 206 Z", name: "Łopatka lewa", fill: "#e4dac6", mirror: true },
            ...[0, 1, 2, 3, 4, 5].map((index): Part => ({ d: `M146 ${140 + index * 14} Q114 ${136 + index * 14} 108 ${158 + index * 15} L112 ${162 + index * 15} Q120 ${144 + index * 14} 146 ${148 + index * 14} Z`, name: "Żebra lewe (tył)", fill: "#d9cfb8", mirror: true }))]),
    ...Array.from({ length: side === "przod" ? 5 : 12 }, (_, index): Part => { const top = side === "przod" ? 228 : 130; const step = side === "przod" ? 18 : 16.5; return { d: rect(142, top + index * step, 16, step - 3, 3), name: side === "przod" || index >= 7 ? "Kręgosłup lędźwiowy" : "Kręgosłup piersiowy", fill: "#e4dac6" }; }),
    { d: "M108 322 Q128 310 146 330 L146 352 Q128 366 112 360 Q102 342 108 322 Z", name: "Kość biodrowa lewa (miednica)", fill: "#ece4d2", mirror: true },
    ...(side === "tyl" ? [{ d: "M140 322 L160 322 L156 362 L144 362 Z", name: "Kość krzyżowa i ogonowa", fill: "#d9cfb8" }] : []),
    { d: ellipse(97, 132, 12, 12), name: "Staw barkowy lewy", fill: "#e0d6c0", mirror: true },
    { d: rect(86, 140, 12, 112, 5), name: "Kość ramienna lewa", fill: "#ece4d2", mirror: true },
    { d: ellipse(88, 254, 8, 8), name: "Łokieć lewy", fill: "#e0d6c0", mirror: true },
    { d: "M78 260 L86 262 L80 356 L72 354 Z", name: "Kość promieniowa lewa", fill: "#ece4d2", mirror: true },
    { d: "M88 262 L95 262 L88 358 L82 356 Z", name: "Kość łokciowa lewa", fill: "#e4dac6", mirror: true },
    { d: ellipse(76, 386, 11, 22), name: "Kości dłoni lewej", fill: "#e0d6c0", mirror: true },
    { d: ellipse(126, 370, 10, 10), name: "Staw biodrowy lewy", fill: "#e0d6c0", mirror: true },
    { d: "M122 376 L134 376 L136 518 L124 518 Z", name: "Kość udowa lewa", fill: "#ece4d2", mirror: true },
    { d: ellipse(130, 530, side === "przod" ? 10 : 12, 10), name: side === "przod" ? "Rzepka lewa" : "Staw kolanowy lewy", fill: "#e0d6c0", mirror: true },
    { d: "M124 542 L134 542 L132 662 L124 662 Z", name: "Kość piszczelowa lewa", fill: "#ece4d2", mirror: true },
    { d: "M116 546 L121 546 L120 656 L116 656 Z", name: "Kość strzałkowa lewa", fill: "#e4dac6", mirror: true },
    { d: ellipse(130, 678, 17, 9), name: "Kości stopy lewej", fill: "#e0d6c0", mirror: true },
];
function Shapes({ parts, base, faded = false }: {
    parts: Part[];
    base?: string;
    faded?: boolean;
}) {
    const render = (part: Part, name: string, key: string) => part.line
        ? <g key={key} className="body-part body-line" data-name={name}><path d={part.d} data-name={name} fill="none" stroke="transparent" strokeWidth={part.line + 8} strokeLinecap="round"/><path d={part.d} data-name={name} fill="none" stroke={part.fill} strokeWidth={part.line} strokeLinecap="round" strokeLinejoin="round"/></g>
        : <path key={key} d={part.d} data-name={name} fillRule={part.hollow ? "evenodd" : undefined} fill={part.fill ?? base ?? "#e8b796"} stroke={part.stroke ?? "rgba(0,0,0,.28)"} strokeWidth={1} opacity={faded ? 0.18 : 1} className="body-part"/>;
    return <>{parts.map((part, index) => render(part, part.name, `l${index}`))}<g transform="translate(300 0) scale(-1 1)">{parts.filter((part) => part.mirror).map((part, index) => render(part, swapSide(part.name), `r${index}`))}</g></>;
}
export function HumanBody() {
    const [pins, setPins] = useStoredState<Pin[]>("zdrowie:cialo", []);
    const [layer, setLayer] = useState<Layer>("skora");
    const [side, setSide] = useState<Side>("przod");
    const [hover, setHover] = useState("");
    const [editing, setEditing] = useState<Pin | null>(null);
    const [isNew, setIsNew] = useState(false);
    const [filter, setFilter] = useState<PinStatus | "all">("all");
    const svg = useRef<SVGSVGElement>(null);
    const depth = layers.findIndex((item) => item.id === layer);
    const click = (event: MouseEvent<SVGSVGElement>) => {
        const target = event.target as SVGElement;
        const name = target.getAttribute("data-name");
        if (!name || !svg.current)
            return;
        const point = svg.current.createSVGPoint();
        point.x = event.clientX;
        point.y = event.clientY;
        const local = point.matrixTransform(svg.current.getScreenCTM()?.inverse());
        setIsNew(true);
        setEditing({ id: newId(), layer, side, x: Math.round(local.x), y: Math.round(local.y), region: name, title: "", status: "do-leczenia", date: isoDate() });
    };
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editing)
            return;
        const form = new FormData(event.currentTarget);
        const pin: Pin = { ...editing, region: String(form.get("region") ?? editing.region).trim() || editing.region, title: String(form.get("title") ?? "").trim() || editing.region, status: (form.get("status") as PinStatus) || "do-leczenia", note: String(form.get("note") ?? "").trim() || undefined, date: String(form.get("date") || isoDate()) };
        setPins((current) => (isNew ? [...current, pin] : current.map((item) => (item.id === pin.id ? pin : item))));
        setEditing(null);
    };
    const shown = pins.filter((pin) => filter === "all" || pin.status === filter).sort((a, b) => b.date.localeCompare(a.date));
    const layerContent: Record<Layer, ReactNode> = useMemo(() => ({
        skora: <Shapes parts={silhouette(side)} base="#e8b796"/>,
        miesnie: <><Shapes parts={silhouette(side)} base="#7a2f35"/><Shapes parts={muscles(side)}/></>,
        naczynia: <><Shapes parts={silhouette(side)} base="#e8b796" faded/><Shapes parts={vessels}/></>,
        nerwy: <><Shapes parts={silhouette(side)} base="#e8b796" faded/><Shapes parts={nerves}/></>,
        narzady: <><Shapes parts={silhouette(side)} base="#e8b796" faded/><Shapes parts={organs}/></>,
        kosci: <><Shapes parts={silhouette(side)} base="#e8b796" faded/><Shapes parts={bones(side)}/></>,
    }), [side]);
    return <div className="body-view">
    <section className="workspace-card body-stage">
      <div className="body-controls">
        <div className="view-switch"><button className={side === "przod" ? "selected" : ""} onClick={() => setSide("przod")}>Przód</button><button className={side === "tyl" ? "selected" : ""} onClick={() => setSide("tyl")}>Tył</button></div>
        <div className="body-depth"><span>Skóra</span><input type="range" min={0} max={layers.length - 1} value={depth} onChange={(event) => setLayer(layers[Number(event.target.value)].id)} aria-label="Głębokość warstwy"/><span>Kości</span></div>
      </div>
      <div className="body-layers">{layers.map((item) => <button key={item.id} className={layer === item.id ? "selected" : ""} onClick={() => setLayer(item.id)}><b>{item.label}</b><small>{item.hint}</small><i>{pins.filter((pin) => pin.layer === item.id).length}</i></button>)}</div>
      <div className="body-canvas">
        <svg ref={svg} viewBox="0 0 300 720" className={`body-svg layer-${layer}`} onClick={click} onMouseMove={(event) => setHover((event.target as SVGElement).getAttribute("data-name") ?? "")} onMouseLeave={() => setHover("")} role="img" aria-label="Sylwetka człowieka">
          <text x="18" y="18" className="body-side-label">LEWA</text><text x="282" y="18" textAnchor="end" className="body-side-label">PRAWA</text>
          {layerContent[layer]}
          {pins.filter((pin) => pin.side === side).map((pin) => {
            const own = pin.layer === layer;
            return <g key={pin.id} className={`body-pin ${own ? "" : "is-other"}`} onClick={(event) => { event.stopPropagation(); if (own) {
                setIsNew(false);
                setEditing(pin);
            }
            else
                setLayer(pin.layer); }}>
            <circle cx={pin.x} cy={pin.y} r={own ? 9 : 5} fill={pinStatuses[pin.status].color} stroke="#0b1020" strokeWidth={2}/>{own && <circle cx={pin.x} cy={pin.y} r={14} fill="none" stroke={pinStatuses[pin.status].color} strokeOpacity={0.45} strokeWidth={2}/>}
            <title>{`${pin.title} — ${pin.region}`}</title></g>;
        })}
        </svg>
        <div className="body-hover">{hover ? <><MapPin size={13}/>{hover} <small>— kliknij, żeby dodać notatkę</small></> : <small>Najedź na ciało, kliknij, żeby dodać notatkę. Mniejsze kropki to wpisy z innych warstw.</small>}</div>
      </div>
    </section>
    <aside className="workspace-card body-notes">
      <div className="workspace-toolbar"><h3>Notatki o ciele</h3></div>
      <div className="pill-row body-filter"><button className={filter === "all" ? "selected" : ""} onClick={() => setFilter("all")}>Wszystkie <b>{pins.length}</b></button>{(Object.keys(pinStatuses) as PinStatus[]).map((key) => <button key={key} className={filter === key ? "selected" : ""} onClick={() => setFilter(key)}>{pinStatuses[key].label}</button>)}</div>
      <ul>{shown.map((pin) => <li key={pin.id} style={{ "--st": pinStatuses[pin.status].color } as React.CSSProperties}>
        <button className="body-note-main" onClick={() => { setSide(pin.side); setLayer(pin.layer); }}><i /><div><strong>{pin.title}</strong><small>{pin.region} · {layers.find((item) => item.id === pin.layer)?.label} · {pin.side === "przod" ? "przód" : "tył"} · {pin.date.split("-").reverse().join(".")}</small>{pin.note && <p>{pin.note}</p>}<em>{pinStatuses[pin.status].label}</em></div></button>
        <span className="row-actions"><button className="icon-button" onClick={() => { setIsNew(false); setEditing(pin); }} aria-label="Edytuj"><Pencil size={13}/></button><button className="icon-button" onClick={() => { if (window.confirm(`Usunąć „${pin.title}”?`))
            setPins((current) => current.filter((item) => item.id !== pin.id)); }} aria-label="Usuń"><Trash2 size={13}/></button></span>
      </li>)}</ul>
      {!shown.length && <p className="health-empty">Wybierz warstwę (skóra → kości) i kliknij miejsce na sylwetce, żeby zapisać, co jest do leczenia albo w trakcie leczenia.</p>}
    </aside>
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={editing.id} className="form-modal compact-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{isNew ? "Nowa notatka" : "Notatka"} — {layers.find((item) => item.id === editing.layer)?.label}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Miejsce<input name="region" defaultValue={editing.region}/></label>
      <label>Co jest nie tak<input name="title" autoFocus defaultValue={editing.title} placeholder="Np. ból przy zginaniu, znamię do sprawdzenia"/></label>
      <div className="form-row"><label>Status<select name="status" defaultValue={editing.status}>{(Object.keys(pinStatuses) as PinStatus[]).map((key) => <option key={key} value={key}>{pinStatuses[key].label}</option>)}</select></label><label>Data<input name="date" type="date" defaultValue={editing.date}/></label></div>
      <label>Notatka<textarea name="note" rows={4} defaultValue={editing.note} placeholder="Objawy, od kiedy, co zalecił lekarz, jakie leki…"/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </div>;
}
