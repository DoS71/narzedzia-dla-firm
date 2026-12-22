import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Workflow, Clock, Code2, Table2, Mail, Brain, GitBranch, Repeat, CircleDot, Plug, Maximize2, Minus, Plus, X } from "lucide-react";
import { Header } from "./WorkspacePages";
import { DataScopeContext } from "./store";
import "./automatyzacje.css";
import { demoFlows, flows as realFlows, kindLabel, layout, type Flow, type FlowNode, type NodeKind, type Placed } from "./automatyzacje";
const icons: Record<NodeKind, typeof Clock> = {
    wyzwalacz: Clock, poczta: Mail, kod: Code2, arkusz: Table2, api: Plug,
    model: Brain, warunek: GitBranch, petla: Repeat, koniec: CircleDot,
};
const W = 174, H = 60, GAP_X = 58, GAP_Y = 22, PAD = 26;
const x0 = (col: number) => PAD + col * (W + GAP_X);
const y0 = (row: number) => PAD + row * (H + GAP_Y);
function curve(from: Placed, to: Placed) {
    const sx = x0(from.col) + W, sy = y0(from.row) + H / 2, tx = x0(to.col), ty = y0(to.row) + H / 2;
    const reach = Math.max(36, Math.abs(tx - sx) * 0.45);
    return `M ${sx} ${sy} C ${sx + reach} ${sy}, ${tx - reach} ${ty}, ${tx} ${ty}`;
}
export function AutomationPage({ embedded }: {
    embedded?: boolean;
} = {}) {
    const demo = useContext(DataScopeContext) === "demo";
    const flows = demo ? demoFlows : realFlows;
    const [openId, setOpenId] = useState(flows[0].id);
    const flow: Flow = flows.find((item) => item.id === openId) ?? flows[0];
    const plan = useMemo(() => layout(flow), [flow]);
    const [picked, setPicked] = useState<FlowNode | null>(null);
    const frame = useRef<HTMLDivElement>(null);
    const drag = useRef<{
        x: number;
        y: number;
        vx: number;
        vy: number;
    } | null>(null);
    const width = x0(plan.cols - 1) + W + PAD, height = y0(plan.rows - 1) + H + PAD;
    const [box, setBox] = useState({ width: 0, height: 0 });
    useEffect(() => {
        const element = frame.current;
        if (!element)
            return;
        const observer = new ResizeObserver(([entry]) => setBox({ width: entry.contentRect.width, height: entry.contentRect.height }));
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    const whole = useMemo(() => {
        const scale = box.width ? Math.max(0.2, Math.min(1, (box.width - 24) / width, (box.height - 24) / height)) : 1;
        return { zoom: scale, x: (box.width - width * scale) / 2, y: (box.height - height * scale) / 2 };
    }, [box, width, height]);
    const base = useMemo(() => {
        const scale = box.height ? Math.max(0.7, Math.min(1, (box.height - 24) / height)) : 1;
        return { zoom: scale, x: 14, y: Math.max(12, (box.height - height * scale) / 2) };
    }, [box, height]);
    const [moved, setMoved] = useState<{
        zoom: number;
        x: number;
        y: number;
    } | null>(null);
    const view = moved ?? base;
    const setView = (next: (now: {
        zoom: number;
        x: number;
        y: number;
    }) => {
        zoom: number;
        x: number;
        y: number;
    }) => setMoved((now) => next(now ?? base));
    const fit = () => setMoved(whole);
    const wheel = (event: React.WheelEvent) => {
        const box = frame.current?.getBoundingClientRect();
        if (!box)
            return;
        const px = event.clientX - box.left, py = event.clientY - box.top;
        setView((now) => {
            const zoom = Math.min(1.8, Math.max(0.3, now.zoom * (event.deltaY < 0 ? 1.12 : 1 / 1.12)));
            return { zoom, x: px - ((px - now.x) / now.zoom) * zoom, y: py - ((py - now.y) / now.zoom) * zoom };
        });
    };
    const step = (factor: number) => setView((now) => {
        const box = frame.current?.getBoundingClientRect();
        const px = (box?.width ?? 0) / 2, py = (box?.height ?? 0) / 2;
        const zoom = Math.min(1.8, Math.max(0.3, now.zoom * factor));
        return { zoom, x: px - ((px - now.x) / now.zoom) * zoom, y: py - ((py - now.y) / now.zoom) * zoom };
    });
    const down = (event: React.PointerEvent) => {
        if (event.button !== 0 || (event.target as HTMLElement).closest(".flow-node, .flow-detail"))
            return;
        drag.current = { x: event.clientX, y: event.clientY, vx: view.x, vy: view.y };
        event.currentTarget.setPointerCapture(event.pointerId);
    };
    const move = (event: React.PointerEvent) => {
        const start = drag.current;
        if (!start)
            return;
        setView((now) => ({ ...now, x: start.vx + (event.clientX - start.x), y: start.vy + (event.clientY - start.y) }));
    };
    const up = () => { drag.current = null; };
    const colorOf = (id: string) => flow.groups.find((group) => group.id === id)?.color ?? "#9aa3b8";
    const bands = useMemo(() => {
        const starts = flow.groups
            .map((group) => ({ group, from: Math.min(...plan.placed.filter((item) => item.node.group === group.id).map((item) => item.col)) }))
            .filter((band) => Number.isFinite(band.from))
            .sort((a, b) => a.from - b.from);
        return starts.map((band, index) => ({ ...band, to: index + 1 < starts.length ? starts[index + 1].from : plan.cols }));
    }, [flow, plan]);
    const near = picked ? new Set(flow.edges.filter((edge) => edge.from === picked.id || edge.to === picked.id).flatMap((edge) => [edge.from, edge.to])) : null;
    const dim = (id: string) => Boolean(near && !near.has(id));
    return <div className={embedded ? "automation-page automation-embedded" : "page workspace-page automation-page"}>
    {!embedded && <Header icon={Workflow} title="Automatyzacje" subtitle="Przepływy n8n: co robią, z czego się składają i jak płyną dane."/>}

    <div className="flow-picker">
      {flows.map((item) => <button key={item.id} className={item.id === flow.id ? "selected" : ""} onClick={() => { setOpenId(item.id); setPicked(null); setMoved(null); }}>
        <strong>{item.name}</strong>
        <span>{item.trigger}</span>
        <em className={`flow-state is-${item.state === "działa" ? "on" : "off"}`}><i />{item.state}</em>
      </button>)}
    </div>

    <section className="workspace-card flow-about">
      <p className="flow-what">{flow.what}</p>
      <div className="flow-facts">
        <div><span>Wyzwalacz</span><b>{flow.trigger}</b></div>
        <div><span>Węzłów w n8n</span><b>{flow.nodeCount}</b></div>
        <div><span>Etapy</span><b>{flow.groups.length}</b></div>
        <div><span>Stan</span><b className={`flow-state-text is-${flow.state === "działa" ? "on" : "off"}`}>{flow.state}</b></div>
      </div>
      {flow.note && <p className="tiny-note">{flow.note}</p>}
    </section>

    <section className="workspace-card flow-canvas-card">
      <div className="flow-toolbar">
        <div className="flow-legend">{flow.groups.map((group) => <span key={group.id} title={group.what}><i style={{ background: group.color }}/>{group.label}</span>)}</div>
        <div className="flow-zoom">
          <button className="icon-button" onClick={() => step(1 / 1.2)} aria-label="Oddal"><Minus size={14}/></button>
          <small>{Math.round(view.zoom * 100)} %</small>
          <button className="icon-button" onClick={() => step(1.2)} aria-label="Przybliż"><Plus size={14}/></button>
          <button className="secondary-button compact-button" onClick={fit}><Maximize2 size={13}/>Całość</button>
        </div>
      </div>
      <div className="flow-canvas" ref={frame} style={{ height: Math.max(300, Math.min(560, height + 60)) }} onWheel={wheel} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onScroll={(event) => { event.currentTarget.scrollLeft = 0; event.currentTarget.scrollTop = 0; }}>
        <div className="flow-plane" style={{ width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
          {bands.map((band) => <div key={band.group.id} className="flow-band" style={{ left: x0(band.from) - GAP_X / 2, width: (band.to - band.from) * (W + GAP_X), height,
                background: `linear-gradient(${band.group.color}0d, transparent 60%)`, borderColor: `${band.group.color}1f` }}>
            <span style={{ color: band.group.color, borderColor: `${band.group.color}44` }}>{band.group.label}</span>
          </div>)}
          <svg width={width} height={height} className="flow-wires">
            {flow.edges.map((edge) => {
            const from = plan.at.get(edge.from), to = plan.at.get(edge.to);
            if (!from || !to)
                return null;
            const lit = Boolean(picked && (edge.from === picked.id || edge.to === picked.id));
            const path = curve(from, to);
            return <g key={`${edge.from}-${edge.to}`} className={`flow-wire ${lit ? "is-lit" : ""} ${picked && !lit ? "is-dim" : ""}`}>
                <path d={path}/>
                {edge.label && <text><textPath href={`#t-${edge.from}-${edge.to}`} startOffset="52%">{edge.label}</textPath></text>}
                <path id={`t-${edge.from}-${edge.to}`} d={path} fill="none" stroke="none"/>
              </g>;
        })}
          </svg>
          {plan.placed.map(({ node, col, row }) => {
            const Icon = icons[node.kind];
            return <button key={node.id} type="button" className={`flow-node ${picked?.id === node.id ? "is-picked" : ""} ${dim(node.id) ? "is-dim" : ""}`} style={{ left: x0(col), top: y0(row), width: W, height: H, borderColor: picked?.id === node.id ? colorOf(node.group) : undefined }} onClick={() => setPicked(picked?.id === node.id ? null : node)}>
              <i style={{ background: `${colorOf(node.group)}22`, color: colorOf(node.group) }}><Icon size={15}/></i>
              <span><strong>{node.label}</strong><small>{kindLabel[node.kind]}</small></span>
              {node.count && <em title={`${node.count} takich węzłów w n8n`}>×{node.count}</em>}
            </button>;
        })}
        </div>
        {picked && <aside className="flow-detail">
          <button className="icon-button" onClick={() => setPicked(null)} aria-label="Zamknij"><X size={14}/></button>
          <span className="soft-tag" style={{ color: colorOf(picked.group) }}>{flow.groups.find((group) => group.id === picked.group)?.label}</span>
          <h3>{picked.label}</h3>
          <small>{kindLabel[picked.kind]}{picked.count && ` · ${picked.count} węzłów w n8n`}</small>
          <p>{picked.note}</p>
        </aside>}
      </div>
      <p className="flow-hint">Przeciągnij, żeby przesunąć. Kółko przybliża. Kliknij kafelek — zobaczysz, co robi.</p>
    </section>

    <section className="workspace-card flow-stages">
      <h3>Co się dzieje po kolei</h3>
      <ol>{flow.groups.map((group, index) => <li key={group.id} style={{ "--stage": group.color } as React.CSSProperties}>
        <i>{index + 1}</i>
        <div><strong>{group.label}</strong><p>{group.what}</p>
          <span className="flow-stage-nodes">{flow.nodes.filter((node) => node.group === group.id).map((node) => <button key={node.id} onClick={() => setPicked(node)}>{node.label}</button>)}</span>
        </div>
      </li>)}</ol>
    </section>
  </div>;
}
