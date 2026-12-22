import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ForceGraph3D, { type ForceGraphMethods, type LinkObject, type NodeObject } from "react-force-graph-3d";
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, MeshPhongMaterial, type Object3D, type PerspectiveCamera, Points, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, Vector3 } from "three";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { ChevronRight, Eye, EyeOff, Maximize2, Orbit, Pencil, RotateCcw, X } from "lucide-react";
import { useStoredState } from "../store";
export type MapNote = {
    id: string;
    date: string;
    title: string;
    category: string;
    categories?: string[];
    note?: string;
    group?: string;
    subgroup?: string;
    color?: string;
};
type MapNode = {
    id: string;
    kind: "core" | "sun" | "note" | "tag";
    label: string;
    category: string;
    weight: number;
    note?: MapNote;
    home?: Position;
    color?: string;
    parent?: string;
};
type MapLink = {
    source: string;
    target: string;
    kind: "ray" | "orbit" | "link" | "tag" | "group" | "sub" | "hub";
};
type Star = NodeObject<MapNode>;
type MapGraph = {
    nodes: Star[];
    links: MapLink[];
    byId: Map<string, Star>;
    neighbours: Map<string, Set<string>>;
    children: Map<string, string[]>;
    ring: number;
    single: boolean;
    kids: Map<string, string[]>;
};
type Position = [
    number,
    number,
    number
];
type Layout = Record<string, Position>;
type Visual = {
    parts: {
        material: {
            opacity: number;
        };
        base: number;
    }[];
    label: CSS2DObject;
    spin?: Object3D[];
};
type Look = {
    focus: string | null;
    lit: Set<string> | null;
    filtering: boolean;
    visibleIds: Set<string>;
    neighbours: Map<string, Set<string>>;
    near: Set<string>;
    titles: boolean;
    current: string | null;
    trail: Set<string>;
    branch: Set<string> | null;
};
const colors: Record<string, string> = { Marketing: "#f2a65a", Cennik: "#66d39a", Another: "#b08cec", "Główny wątek zmian": "#719bf7", UODO: "#e57578", "Moje zdrowie": "#5ec8d8" };
const groupColors: Record<string, string> = { Notatki: "#a9b8d6", Zadania: "#c9d3e8", Zrobione: "#66d39a", Nieruszone: "#f07878", "W trakcie": "#f2c94c", "Zasady i decyzje": "#8fb4ff", "Ludzie i informacje": "#7fd6c2", "Pomysły i ryzyka": "#e8a2d0" };
const tagColor = "#f08fb5";
const extraColors = ["#f2a65a", "#5ec8d8", "#e889d8", "#9ad06a", "#f07878", "#c8b4ff", "#7fd6c2", "#e8c65a"];
const categoryColor = (name: string) => colors[name] ?? extraColors[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % extraColors.length];
const colorOf = (node: MapNode) => node.color ?? (node.kind === "core" ? "#6fb6ff" : node.kind === "tag" ? tagColor : categoryColor(node.category));
const categoriesOf = (note: MapNote) => (note.categories?.length ? note.categories : [note.category]);
const radiusOf = (node: MapNode) => (node.kind === "core" ? 28 : node.kind === "sun" ? 6 : node.id.startsWith("group:") ? 3.6 : node.kind === "tag" ? 2.2 : 2.2 + Math.min(node.weight, 8) * 0.35);
const linkedTitles = (text: string) => [...text.matchAll(/\[\[([^\]]+)\]\]/g)].map((match) => match[1].split("|")[0].trim().toLowerCase());
const tagsOf = (text: string) => [...text.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]{2,})/gu)].map((match) => match[1].toLowerCase());
const idOf = (end: unknown) => (typeof end === "object" && end !== null ? (end as MapNode).id : String(end));
const round = (value?: number) => Math.round((value ?? 0) * 10) / 10;
function buildGraph(notes: MapNote[], categories: string[]): MapGraph {
    const byId = new Map<string, Star>();
    const links: MapLink[] = [];
    const neighbours = new Map<string, Set<string>>();
    const connect = (source: string, target: string, kind: MapLink["kind"]) => {
        if (source === target || neighbours.get(source)?.has(target))
            return;
        links.push({ source, target, kind });
        for (const [from, to] of [[source, target], [target, source]]) {
            if (!neighbours.has(from))
                neighbours.set(from, new Set());
            neighbours.get(from)?.add(to);
            const node = byId.get(from);
            if (node)
                node.weight += 1;
        }
    };
    const areas = [...new Set([...categories, ...notes.flatMap(categoriesOf)])];
    byId.set("core", { id: "core", kind: "core", label: "Baza danych", category: "", weight: 0, home: [0, 0, 0] });
    const ring = areas.length === 1 ? 160 + 8 * Math.sqrt(notes.length) : 300 + 22 * Math.sqrt(notes.length);
    areas.forEach((category, index) => {
        const angle = (index / areas.length) * 2 * Math.PI;
        byId.set(`sun:${category}`, { id: `sun:${category}`, kind: "sun", label: category, category, weight: 0, home: [Math.cos(angle) * ring, 0, Math.sin(angle) * ring] });
        connect("core", `sun:${category}`, "ray");
    });
    for (const note of notes)
        byId.set(`note:${note.id}`, { id: `note:${note.id}`, kind: "note", label: note.title, category: categoriesOf(note)[0], weight: 0, note, color: note.color });
    const byTitle = new Map(notes.map((note) => [note.title.trim().toLowerCase(), `note:${note.id}`]));
    for (const note of notes) {
        const id = `note:${note.id}`;
        const star = byId.get(id);
        for (const category of categoriesOf(note)) {
            const first = category === categoriesOf(note)[0];
            if (!note.group) {
                connect(id, `sun:${category}`, "orbit");
                if (first && star)
                    star.parent = `sun:${category}`;
                continue;
            }
            const hub = `group:${category}:${note.group}`;
            if (!byId.has(hub)) {
                byId.set(hub, { id: hub, kind: "tag", label: note.group, category, weight: 0, color: groupColors[note.group], parent: `sun:${category}` });
                connect(hub, `sun:${category}`, "hub");
            }
            if (!note.subgroup) {
                connect(id, hub, "group");
                if (first && star)
                    star.parent = hub;
                continue;
            }
            const sub = `${hub}:${note.subgroup}`;
            if (!byId.has(sub)) {
                byId.set(sub, { id: sub, kind: "tag", label: note.subgroup, category, weight: 0, color: groupColors[note.subgroup], parent: hub });
                connect(sub, hub, "sub");
            }
            connect(id, sub, "group");
            if (first && star)
                star.parent = sub;
        }
        for (const title of linkedTitles(note.note ?? "")) {
            const target = byTitle.get(title);
            if (target)
                connect(id, target, "link");
        }
        for (const tag of tagsOf(note.note ?? "")) {
            if (!byId.has(`tag:${tag}`))
                byId.set(`tag:${tag}`, { id: `tag:${tag}`, kind: "tag", label: `#${tag}`, category: "", weight: 0 });
            connect(id, `tag:${tag}`, "tag");
        }
    }
    const children = new Map<string, string[]>();
    for (const category of areas) {
        const members = notes.filter((note) => categoriesOf(note).includes(category)).map((note) => `note:${note.id}`);
        const inside = new Set(members);
        const tags = [...byId.values()].filter((node) => node.kind === "tag" && [...(neighbours.get(node.id) ?? [])].every((id) => inside.has(id))).map((node) => node.id);
        const hubs = [...byId.keys()].filter((id) => id.startsWith(`group:${category}:`));
        children.set(`sun:${category}`, [...members, ...tags, ...hubs]);
    }
    const kids = new Map<string, string[]>();
    for (const node of byId.values())
        if (node.parent)
            kids.set(node.parent, [...(kids.get(node.parent) ?? []), node.id]);
    return { nodes: [...byId.values()], links, byId, neighbours, children, ring, single: areas.length === 1, kids };
}
function pin(node: Star, position?: Position) {
    if (position) {
        [node.fx, node.fy, node.fz] = position;
        return;
    }
    delete node.fx;
    delete node.fy;
    delete node.fz;
}
function flattenForce(strength: number) {
    let nodes: Star[] = [];
    const force = (alpha: number) => { for (const node of nodes)
        node.vy = (node.vy ?? 0) - (node.y ?? 0) * strength * alpha; };
    return Object.assign(force, { initialize: (all: Star[]) => { nodes = all; } });
}
function clusterForce(graph: MapGraph, strength: number) {
    const home = new Map<string, Star>();
    for (const node of graph.nodes) {
        const sun = node.kind === "note" ? graph.byId.get(`sun:${node.category}`) : node.kind === "tag" ? [...graph.children].filter(([, members]) => members.includes(node.id)).map(([id]) => graph.byId.get(id))[0] : undefined;
        const parent = node.parent ? graph.byId.get(node.parent) : undefined;
        if (node.id.startsWith("group:") && node.id.split(":").length > 3 && parent)
            home.set(node.id, parent);
        else if (sun && !(graph.single && node.id.startsWith("group:")))
            home.set(node.id, sun);
    }
    for (const link of graph.links)
        if (link.kind === "group") {
            const hub = graph.byId.get(idOf(link.target));
            if (hub)
                home.set(idOf(link.source), hub);
        }
    let nodes: Star[] = [];
    const force = (alpha: number) => {
        for (const node of nodes) {
            const sun = home.get(node.id);
            if (!sun)
                continue;
            const k = node.kind === "note" ? strength * 0.25 : strength;
            node.vx = (node.vx ?? 0) + ((sun.x ?? 0) - (node.x ?? 0)) * k * alpha;
            node.vy = (node.vy ?? 0) + ((sun.y ?? 0) - (node.y ?? 0)) * k * alpha;
            node.vz = (node.vz ?? 0) + ((sun.z ?? 0) - (node.z ?? 0)) * k * alpha;
        }
    };
    return Object.assign(force, { initialize: (all: Star[]) => { nodes = all; } });
}
let glow: CanvasTexture | null = null;
function glowTexture(): CanvasTexture {
    if (glow)
        return glow;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
        const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
        gradient.addColorStop(0.22, "rgba(255, 255, 255, .5)");
        gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 128, 128);
    }
    glow = new CanvasTexture(canvas);
    return glow;
}
let cloud: CanvasTexture | null = null;
function nebulaTexture(): CanvasTexture {
    if (cloud)
        return cloud;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (ctx) {
        let seed = 11;
        const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        for (let puff = 0; puff < 22; puff++) {
            const angle = random() * 2 * Math.PI, reach = random() * 44, radius = 30 + random() * 46;
            const x = 128 + Math.cos(angle) * reach, y = 128 + Math.sin(angle) * reach;
            const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
            gradient.addColorStop(0, `rgba(255, 255, 255, ${0.08 + random() * 0.1})`);
            gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, 256, 256);
        }
    }
    cloud = new CanvasTexture(canvas);
    return cloud;
}
function makeLabel(node: MapNode): CSS2DObject {
    const element = document.createElement("div");
    const level = node.id.startsWith("group:") ? (node.id.split(":").length > 3 ? " is-sub" : " is-hub") : "";
    element.className = `knowledge-map-label is-${node.kind}${level}`;
    element.textContent = node.label.length > 34 ? `${node.label.slice(0, 33)}…` : node.label;
    if (node.kind === "sun")
        element.style.setProperty("--dot", colorOf(node));
    else if (node.kind !== "note")
        element.style.color = colorOf(node);
    const label = new CSS2DObject(element);
    label.center.set(0.5, node.kind === "sun" ? -0.7 : -0.55);
    return label;
}
function earthTextures(): [
    CanvasTexture,
    CanvasTexture
] {
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const surface = document.createElement("canvas"), clouds = document.createElement("canvas");
    surface.width = clouds.width = 1024;
    surface.height = clouds.height = 512;
    const ground = surface.getContext("2d"), sky = clouds.getContext("2d");
    if (ground) {
        const ocean = ground.createLinearGradient(0, 0, 0, 512);
        ocean.addColorStop(0, "#0d3f86");
        ocean.addColorStop(0.5, "#1f6fcf");
        ocean.addColorStop(1, "#0d3f86");
        ground.fillStyle = ocean;
        ground.fillRect(0, 0, 1024, 512);
        for (let continent = 0; continent < 7; continent++) {
            const cx = random() * 1024, cy = 110 + random() * 290, spread = 60 + random() * 90;
            for (let blob = 0; blob < 55; blob++) {
                const x = cx + (random() - 0.5) * spread * 2.2, y = cy + (random() - 0.5) * spread * 1.3, radius = 8 + random() * 30;
                ground.fillStyle = random() < 0.22 ? "#9a8a55" : random() < 0.5 ? "#3f8f4a" : "#2f7a3c";
                for (const shift of [-1024, 0, 1024]) {
                    ground.beginPath();
                    ground.arc(x + shift, y, radius, 0, 2 * Math.PI);
                    ground.fill();
                }
            }
        }
        ground.fillStyle = "#eef4ff";
        ground.fillRect(0, 0, 1024, 26);
        ground.fillRect(0, 486, 1024, 26);
    }
    if (sky) {
        for (let wisp = 0; wisp < 160; wisp++) {
            const x = random() * 1024, y = 40 + random() * 432;
            sky.fillStyle = `rgba(255, 255, 255, ${0.08 + random() * 0.22})`;
            sky.beginPath();
            sky.ellipse(x, y, 20 + random() * 70, 4 + random() * 10, (random() - 0.5) * 0.5, 0, 2 * Math.PI);
            sky.fill();
        }
    }
    return [new CanvasTexture(surface), new CanvasTexture(clouds)];
}
function makeCore(): {
    object: Group;
    visual: Visual;
} {
    const r = 28, object = new Group(), parts: Visual["parts"] = [];
    const track = <T extends {
        opacity: number;
    }>(material: T, base: number) => { material.opacity = base; parts.push({ material, base }); return material; };
    const [surface, clouds] = earthTextures();
    const atmosphere = new Sprite(track(new SpriteMaterial({ map: glowTexture(), color: "#6fb6ff", transparent: true, blending: AdditiveBlending, depthWrite: false }), 0.9));
    atmosphere.scale.setScalar(r * 4.4);
    const earth = new Mesh(new SphereGeometry(r, 48, 32), track(new MeshPhongMaterial({ map: surface, shininess: 18, emissive: new Color("#0b1d3a"), transparent: true }), 1));
    const sky = new Mesh(new SphereGeometry(r * 1.03, 48, 32), track(new MeshPhongMaterial({ map: clouds, transparent: true, depthWrite: false }), 0.9));
    earth.rotation.z = sky.rotation.z = 0.41;
    const label = makeLabel({ id: "core", kind: "core", label: "", category: "", weight: 0 });
    object.add(atmosphere, earth, sky, label);
    return { object, visual: { parts, label, spin: [earth, sky] } };
}
function makeVisual(node: MapNode): {
    object: Group;
    visual: Visual;
} {
    if (node.kind === "core")
        return makeCore();
    const color = colorOf(node), r = radiusOf(node), object = new Group(), parts: Visual["parts"] = [];
    const track = <T extends {
        opacity: number;
    }>(material: T, base: number) => { material.opacity = base; parts.push({ material, base }); return material; };
    const halo = new Sprite(track(new SpriteMaterial({ map: glowTexture(), color, transparent: true, blending: AdditiveBlending, depthWrite: false }), node.kind === "sun" ? 0.95 : 0.6));
    halo.scale.setScalar(r * (node.kind === "sun" ? 9 : 6));
    const body = node.kind === "tag"
        ? new Mesh(new TorusGeometry(r, r * 0.25, 8, 28), track(new MeshBasicMaterial({ color, transparent: true }), 0.95))
        : new Mesh(new SphereGeometry(r, 24, 16), track(new MeshBasicMaterial({ color: node.kind === "sun" ? color : new Color(color).lerp(new Color("#ffffff"), 0.55), transparent: true }), 1));
    const label = makeLabel(node);
    object.add(halo, body, label);
    if (node.kind === "sun") {
        const members = Math.max(1, node.weight - 1);
        const turn = [...node.label].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 628 / 100;
        const nebula = new Sprite(track(new SpriteMaterial({ map: nebulaTexture(), color, rotation: turn, transparent: true, blending: AdditiveBlending, depthWrite: false }), 0.9));
        nebula.scale.setScalar(120 + Math.sqrt(members) * 30);
        nebula.raycast = () => { };
        object.add(nebula);
    }
    object.addEventListener("removed", () => label.element.remove());
    return { object, visual: { parts, label } };
}
function dimmedIn(node: MapNode, look: Look) {
    if (node.kind === "core")
        return false;
    if (look.branch && !look.branch.has(node.id))
        return true;
    if (look.lit && node.id !== look.focus && !look.lit.has(node.id))
        return true;
    if (!look.filtering)
        return false;
    if (node.kind === "note")
        return !look.visibleIds.has(node.id);
    return ![...(look.neighbours.get(node.id) ?? [])].some((id) => look.visibleIds.has(id));
}
function restyle(node: MapNode, visual: Visual, look: Look) {
    const fade = dimmedIn(node, look) ? 0.12 : 1;
    for (const part of visual.parts)
        part.material.opacity = part.base * fade;
    visual.label.element.style.opacity = String(fade);
    const option = node.parent === look.current || look.trail.has(node.id);
    visual.label.visible = node.kind !== "core" && (node.id === look.focus || (node.kind === "sun" ? !look.current || look.trail.has(node.id)
        : node.kind === "note" ? look.titles && node.parent === look.current : node.id.startsWith("group:") ? option : Boolean(look.lit?.has(node.id)) || look.near.has(node.id)));
}
function makeStarfield(count: number, inner = 700): Points {
    const positions = new Float32Array(count * 3), tints = new Float32Array(count * 3), phases = new Float32Array(count), sizes = new Float32Array(count);
    const palette = ["#ffffff", "#cfe0ff", "#ffe9c7", "#d9ccff"].map((hex) => new Color(hex));
    for (let i = 0; i < count; i++) {
        const radius = inner + Math.random() * inner * 3, theta = Math.random() * 2 * Math.PI, phi = Math.acos(2 * Math.random() - 1);
        positions.set([radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta)], i * 3);
        const tint = palette[i % palette.length];
        tints.set([tint.r, tint.g, tint.b], i * 3);
        phases[i] = Math.random() * 100;
        sizes[i] = 1 + Math.random() ** 3 * 3.4;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setAttribute("tint", new BufferAttribute(tints, 3));
    geometry.setAttribute("phase", new BufferAttribute(phases, 1));
    geometry.setAttribute("size", new BufferAttribute(sizes, 1));
    const material = new ShaderMaterial({
        uniforms: { time: { value: 0 }, scale: { value: Math.min(2, window.devicePixelRatio || 1) } },
        vertexShader: `attribute vec3 tint; attribute float phase; attribute float size; uniform float time; uniform float scale; varying vec3 vTint; varying float vGlow;
      void main() { vTint = tint; vGlow = 0.3 + 0.7 * (0.5 + 0.5 * sin(time * (0.6 + fract(phase) * 2.4) + phase));
        gl_PointSize = size * scale * (0.7 + 0.6 * vGlow); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec3 vTint; varying float vGlow;
      void main() { float d = length(gl_PointCoord - vec2(0.5)); gl_FragColor = vec4(vTint, smoothstep(0.5, 0.0, d) * vGlow); }`,
        transparent: true, depthWrite: false, blending: AdditiveBlending,
    });
    return new Points(geometry, material);
}
function supportsWebGL() {
    try {
        const context = document.createElement("canvas").getContext("webgl2") ?? document.createElement("canvas").getContext("webgl");
        context?.getExtension("WEBGL_lose_context")?.loseContext();
        return Boolean(context);
    }
    catch {
        return false;
    }
}
export default function KnowledgeMap({ notes, visible, categories, onEdit, layoutKey = "map:wiedza", editLabel = "Edytuj notatkę" }: {
    notes: MapNote[];
    visible: MapNote[];
    categories: string[];
    onPickCategory?: (category: string) => void;
    onEdit: (id: string) => void;
    layoutKey?: string;
    editLabel?: string;
}) {
    const graph = useMemo(() => buildGraph(notes, categories), [notes, categories]);
    const [titles, setTitles] = useState(false);
    const root = useMemo(() => (categories.length === 1 ? [`sun:${categories[0]}`] : []), [categories]);
    const [path, setPath] = useState<string[]>(root);
    const valid = path.slice(0, root.length).join("|") === root.join("|") && path.every((id) => graph.byId.has(id));
    const trailPath = valid ? path : root;
    const current = trailPath.at(-1) ?? null;
    const branch = useMemo(() => {
        if (!current || current === root[0])
            return null;
        const ids = new Set<string>(trailPath);
        const stack = [current];
        while (stack.length) {
            const id = stack.pop() as string;
            ids.add(id);
            stack.push(...(graph.kids.get(id) ?? []));
        }
        return ids;
    }, [current, graph, root, trailPath]);
    const [layout, setLayout] = useStoredState<Layout>(layoutKey, {});
    const [spacing, setSpacing] = useStoredState<Record<string, number>>(`${layoutKey}:rozstaw`, {});
    const visibleIds = useMemo(() => new Set(visible.map((note) => `note:${note.id}`)), [visible]);
    const filtering = visible.length !== notes.length;
    const engine = useRef<ForceGraphMethods<Star, LinkObject<MapNode, MapLink>> | undefined>(undefined);
    const frame = useRef<HTMLDivElement>(null);
    const visuals = useRef(new Map<string, Visual>());
    const look = useRef<Look | null>(null);
    const fitted = useRef(false);
    const ticks = useRef(0);
    const settled = useRef(false);
    const dragging = useRef<string | null>(null);
    const awaiting = useRef(false);
    const refocus = useRef(false);
    const fitDistance = useRef(0);
    const openRef = useRef<(node: Star) => void>(() => { });
    const [webgl] = useState(supportsWebGL);
    const [extraRenderers] = useState(() => {
        const labels = new CSS2DRenderer();
        labels.domElement.style.zIndex = "0";
        return [labels];
    });
    const [still] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [selected, setSelected] = useState<Star | null>(null);
    const [hovered, setHovered] = useState<string | null>(null);
    const ready = webgl && size.width > 0;
    const compact = size.width < 600;
    const starCount = compact ? 3500 : 7000;
    const focus = selected?.id ?? hovered;
    const lit = useMemo(() => (focus ? graph.neighbours.get(focus) ?? new Set<string>() : null), [focus, graph]);
    const related = selected ? [...(graph.neighbours.get(selected.id) ?? [])].map((id) => graph.byId.get(id)).filter((node): node is Star => node !== undefined && node.kind !== "sun" && node.kind !== "core") : [];
    const moved = Object.keys(layout).length > 0;
    useEffect(() => {
        const element = frame.current;
        if (!element)
            return;
        const observer = new ResizeObserver(([entry]) => setSize({ width: Math.floor(entry.contentRect.width), height: Math.floor(entry.contentRect.height) }));
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    useEffect(() => { fitted.current = false; ticks.current = 0; }, [graph, ready]);
    useEffect(() => {
        const fg = engine.current;
        if (!ready || !fg)
            return;
        fg.d3Force("center", null);
        const spiderLength = (link: MapLink) => {
            const hub = idOf(link.target), size = graph.kids.get(hub)?.length ?? 1, id = idOf(link.source);
            const spread = 0.65 + ([...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 7) * 0.12;
            return ((graph.single ? 70 : 48) + (graph.single ? 13 : 8) * Math.sqrt(size)) * spread * (spacing[hub] ?? 1);
        };
        const wider = (link: MapLink, length: number) => length * (spacing[idOf(link.target)] ?? 1);
        fg.d3Force("charge")?.strength((node: MapNode) => (node.kind === "core" ? -1600 : node.kind === "sun" ? -90 : node.id.startsWith("group:") ? (graph.single ? -900 : -320) : graph.single ? -150 : -60));
        fg.d3Force("link")?.distance((link: MapLink) => (link.kind === "orbit" ? 30 : link.kind === "group" ? spiderLength(link) : link.kind === "sub" ? wider(link, graph.single ? 120 : 80) : link.kind === "hub" ? wider(link, graph.single ? 180 : 120) : link.kind === "tag" ? 22 : 70));
        fg.d3Force("flatten", flattenForce(0.08));
        fg.d3Force("cluster", clusterForce(graph, graph.single ? 0.04 : 0.06));
    }, [graph, ready, spacing]);
    useEffect(() => {
        for (const node of graph.nodes)
            pin(node, layout[node.id] ?? node.home);
        if (settled.current)
            engine.current?.d3ReheatSimulation();
    }, [graph, layout]);
    useEffect(() => {
        look.current = { focus, lit, filtering, visibleIds, neighbours: graph.neighbours, near: look.current?.near ?? new Set(), titles, current, trail: new Set(trailPath), branch };
        for (const id of visuals.current.keys())
            if (!graph.byId.has(id))
                visuals.current.delete(id);
        for (const node of graph.nodes) {
            const visual = visuals.current.get(node.id);
            if (visual)
                restyle(node, visual, look.current);
        }
    }, [focus, lit, filtering, visibleIds, graph, titles, current, branch, path]);
    useEffect(() => {
        const fg = engine.current;
        if (!ready || !fg)
            return;
        const stars = makeStarfield(starCount, Math.max(700, graph.ring * 2.2));
        const material = stars.material as ShaderMaterial;
        fg.scene().add(stars);
        let frameId = 0;
        const drift = (time: number) => {
            material.uniforms.time.value = time / 1000;
            stars.rotation.y = time * 0.000000264;
            stars.rotation.x = Math.sin(time * 0.00003) * 0.06;
            const [earth, sky] = visuals.current.get("core")?.spin ?? [];
            if (earth && sky) {
                earth.rotation.y = time * 0.00012;
                sky.rotation.y = time * 0.00017;
            }
            frameId = requestAnimationFrame(drift);
        };
        if (!still)
            frameId = requestAnimationFrame(drift);
        return () => { cancelAnimationFrame(frameId); fg.scene().remove(stars); stars.geometry.dispose(); material.dispose(); };
    }, [ready, still, starCount, graph.ring]);
    useEffect(() => {
        const fg = engine.current;
        if (!ready || !fg)
            return;
        let frameId = 0, count = 0;
        const check = () => {
            frameId = requestAnimationFrame(check);
            const current = look.current;
            if (++count % 6 !== 0 || !current || !fitDistance.current)
                return;
            const { x: cx, y: cy, z: cz } = fg.camera().position, reach = fitDistance.current * 0.55;
            const close = graph.nodes
                .filter((node) => node.kind === "note" || node.kind === "tag")
                .map((node) => ({ id: node.id, distance: Math.hypot((node.x ?? 0) - cx, (node.y ?? 0) - cy, (node.z ?? 0) - cz) }))
                .filter((star) => star.distance < reach)
                .sort((a, b) => a.distance - b.distance)
                .slice(0, 40);
            const near = new Set(close.map((star) => star.id));
            const changed = [...near].filter((id) => !current.near.has(id)).concat([...current.near].filter((id) => !near.has(id)));
            if (!changed.length)
                return;
            current.near = near;
            for (const id of changed) {
                const node = graph.byId.get(id), visual = visuals.current.get(id);
                if (node && visual)
                    restyle(node, visual, current);
            }
        };
        frameId = requestAnimationFrame(check);
        return () => cancelAnimationFrame(frameId);
    }, [ready, graph]);
    useEffect(() => {
        const swallow = (event: PointerEvent) => { if (!event.isTrusted && event.pointerType === "touch")
            event.stopImmediatePropagation(); };
        window.addEventListener("pointerup", swallow, true);
        return () => window.removeEventListener("pointerup", swallow, true);
    }, []);
    useEffect(() => {
        const controls = engine.current?.controls() as {
            autoRotate?: boolean;
            autoRotateSpeed?: number;
            zoomToCursor?: boolean;
        } | undefined;
        if (!ready || !controls)
            return;
        controls.autoRotate = !still && !selected;
        controls.autoRotateSpeed = 0.0077;
        controls.zoomToCursor = true;
    }, [ready, selected, still]);
    useEffect(() => {
        const controls = engine.current?.controls() as {
            addEventListener?: (type: string, listener: () => void) => void;
            removeEventListener?: (type: string, listener: () => void) => void;
        } | undefined;
        if (!ready || !controls?.addEventListener)
            return;
        const touched = () => { fitted.current = true; };
        controls.addEventListener("start", touched);
        return () => controls.removeEventListener?.("start", touched);
    }, [ready, selected, still]);
    const nodeObject = useCallback((node: Star) => {
        const { object, visual } = makeVisual(node);
        visuals.current.set(node.id, visual);
        if (node.kind === "sun") {
            const element = visual.label.element;
            for (const type of ["pointerdown", "pointerup", "click"])
                element.addEventListener(type, (event) => event.stopPropagation());
            element.addEventListener("click", () => openRef.current(node));
            element.addEventListener("wheel", (event) => { event.preventDefault(); engine.current?.renderer().domElement.dispatchEvent(new WheelEvent("wheel", event)); }, { passive: false });
        }
        if (look.current)
            restyle(node, visual, look.current);
        return object;
    }, []);
    const touchesFocus = (link: MapLink) => focus !== null && (idOf(link.source) === focus || idOf(link.target) === focus);
    const linkColor = (link: MapLink) => {
        if (touchesFocus(link))
            return "rgba(206, 220, 255, .85)";
        if (lit)
            return "rgba(120, 140, 190, .05)";
        if (branch && !(branch.has(idOf(link.source)) && branch.has(idOf(link.target))))
            return "rgba(120, 140, 190, .03)";
        return link.kind === "ray" ? "rgba(190, 220, 255, .22)" : link.kind === "link" ? "rgba(166, 190, 255, .55)" : link.kind === "tag" ? "rgba(240, 143, 181, .22)" : link.kind === "group" || link.kind === "sub" || link.kind === "hub" ? "rgba(190, 200, 230, .16)" : "rgba(130, 150, 200, .2)";
    };
    const frameGalaxy = (ms: number) => {
        const camera = engine.current?.camera() as PerspectiveCamera | undefined;
        if (!camera)
            return;
        const tilt = camera.aspect < 1 ? 0.95 : 0.43;
        const tanV = Math.tan((camera.fov * Math.PI) / 360), tanH = tanV * camera.aspect, up = Math.sin(tilt), back = Math.cos(tilt);
        const orbits = graph.nodes.map((node) => ({ rho: Math.hypot(node.x ?? 0, node.z ?? 0) + radiusOf(node) * 2, y: node.y ?? 0 }));
        const fits = (distance: number) => orbits.every(({ rho, y }) => Array.from({ length: 12 }, (_, step) => (step * Math.PI) / 6).every((angle) => {
            const x = rho * Math.sin(angle), z = rho * Math.cos(angle), depth = distance - (y * up + z * back);
            return depth > 0 && Math.abs(x) <= depth * tanH * 0.94 && Math.abs(y * back - z * up) <= depth * tanV * 0.9;
        }));
        let near = 40, far = 8000;
        for (let i = 0; i < 30; i++) {
            const mid = (near + far) / 2;
            if (fits(mid))
                far = mid;
            else
                near = mid;
        }
        fitDistance.current = far;
        engine.current?.cameraPosition({ x: 0, y: far * up, z: far * back }, { x: 0, y: 0, z: 0 }, ms);
    };
    const targetOf = (node: Star): string | null => {
        if (!current)
            return node.kind === "sun" ? node.id : null;
        return node.parent === current ? node.id : null;
    };
    const goTo = (next: string[]) => {
        setPath(next);
        setSelected(null);
        setHovered(null);
        fitted.current = true;
        const id = next.at(-1);
        if (!id || (next.length === root.length && graph.single)) {
            frameGalaxy(900);
            return;
        }
        const node = graph.byId.get(id);
        if (node)
            flyTo(node);
    };
    const open = (node: Star) => {
        const target = targetOf(node);
        if (!target)
            return;
        const star = graph.byId.get(target);
        if (star?.kind === "note") {
            showCard(star);
            return;
        }
        goTo([...trailPath, target]);
    };
    const showCard = (node: Star) => {
        setSelected(node);
        const camera = engine.current?.camera() as PerspectiveCamera | undefined;
        if (!camera)
            return;
        const target = new Vector3(node.x ?? 0, node.y ?? 0, node.z ?? 0);
        const distance = 90;
        const lift = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion).multiplyScalar(compact ? distance * Math.tan((camera.fov * Math.PI) / 360) * 0.5 : 0);
        const position = camera.position.clone().sub(target).normalize().multiplyScalar(distance).add(target).sub(lift);
        engine.current?.cameraPosition({ x: position.x, y: position.y, z: position.z }, { x: target.x - lift.x, y: target.y - lift.y, z: target.z - lift.z }, 900);
    };
    const flyTo = (center: Star) => {
        const camera = engine.current?.camera() as PerspectiveCamera | undefined;
        if (!camera)
            return;
        const members: string[] = [], stack = [...(graph.kids.get(center.id) ?? [])];
        while (stack.length) {
            const id = stack.pop() as string;
            members.push(id);
            stack.push(...(graph.kids.get(id) ?? []));
        }
        const points = [center, ...members.map((id) => graph.byId.get(id)).filter((node): node is Star => node !== undefined)];
        const at = points.reduce((sum, node) => sum.add(new Vector3(node.x ?? 0, node.y ?? 0, node.z ?? 0)), new Vector3()).divideScalar(points.length);
        const reach = members.map((id) => graph.byId.get(id)).filter((node): node is Star => node !== undefined).map((node) => at.distanceTo(new Vector3(node.x ?? 0, node.y ?? 0, node.z ?? 0))).sort((a, b) => a - b);
        const spread = Math.max(30, reach[Math.floor(reach.length * 0.8)] ?? 0);
        const tanV = Math.tan((camera.fov * Math.PI) / 360);
        const distance = Math.min(Math.max(45, spread / (tanV * 1.3)), camera.position.distanceTo(at));
        const position = camera.position.clone().sub(at).normalize().multiplyScalar(distance).add(at);
        engine.current?.cameraPosition({ x: position.x, y: position.y, z: position.z }, { x: at.x, y: at.y, z: at.z }, 1000);
    };
    useEffect(() => { openRef.current = open; });
    const spreadOut = () => {
        if (!current) {
            const next: Layout = Object.fromEntries(graph.nodes.map((star) => [star.id, [round(star.x), round(star.y), round(star.z)] as Position]));
            for (const sun of graph.nodes.filter((node) => node.kind === "sun")) {
                const shift: Position = [(sun.x ?? 0) * 0.1, 0, (sun.z ?? 0) * 0.1];
                for (const id of [sun.id, ...followersOf(sun.id)]) {
                    const at = next[id];
                    if (at)
                        next[id] = [round(at[0] + shift[0]), at[1], round(at[2] + shift[2])];
                }
            }
            fitted.current = true;
            setLayout(next);
            return;
        }
        for (const id of followersOf(current)) {
            const child = graph.byId.get(id);
            if (child)
                pin(child);
        }
        awaiting.current = true;
        fitted.current = true;
        refocus.current = true;
        setSpacing((value) => ({ ...value, [current]: Math.round((value[current] ?? 1) * 1.1 * 100) / 100 }));
        engine.current?.d3ReheatSimulation();
    };
    const followersOf = (id: string) => {
        const ids = new Set(graph.children.get(id) ?? []), stack = [...(graph.kids.get(id) ?? [])];
        while (stack.length) {
            const next = stack.pop() as string;
            ids.add(next);
            stack.push(...(graph.kids.get(next) ?? []));
        }
        return [...ids];
    };
    const carry = (node: Star) => {
        if (dragging.current === node.id)
            return;
        dragging.current = node.id;
        for (const id of followersOf(node.id)) {
            const child = graph.byId.get(id);
            if (child)
                pin(child);
        }
    };
    const drop = (node: Star) => {
        dragging.current = null;
        pin(node, [round(node.x), round(node.y), round(node.z)]);
        if (followersOf(node.id).length)
            awaiting.current = true;
        else
            place();
    };
    const place = () => setLayout(Object.fromEntries(graph.nodes.map((star) => [star.id, [round(star.x), round(star.y), round(star.z)] as Position])));
    const options = (current ? graph.kids.get(current) ?? [] : graph.nodes.filter((node) => node.kind === "sun").map((node) => node.id))
        .map((id) => graph.byId.get(id)).filter((node): node is Star => node !== undefined && node.kind !== "note");
    const atLeaves = Boolean(current && (graph.kids.get(current) ?? []).some((id) => graph.byId.get(id)?.kind === "note"));
    const countOf = (id: string) => { let count = 0; const stack = [id]; while (stack.length) {
        const next = stack.pop() as string;
        if (graph.byId.get(next)?.kind === "note")
            count += 1;
        stack.push(...(graph.kids.get(next) ?? []));
    } return count; };
    return <div className="knowledge-map" ref={frame}>
    {ready && <ForceGraph3D<MapNode, MapLink> ref={engine} width={size.width} height={size.height} graphData={graph} backgroundColor="rgba(0,0,0,0)" showNavInfo={false} controlType="orbit" extraRenderers={extraRenderers} nodeThreeObject={nodeObject} linkColor={linkColor} linkOpacity={1} linkWidth={(link) => (link.kind === "link" ? 0.6 : 0)} linkDirectionalParticles={(link) => (touchesFocus(link) ? 2 : 0)} linkDirectionalParticleWidth={1.6} linkDirectionalParticleSpeed={0.006} linkDirectionalParticleColor={() => "#e6edff"} warmupTicks={60} cooldownTicks={180} onEngineTick={() => { if (++ticks.current === 2)
            frameGalaxy(0); }} onEngineStop={() => { settled.current = true; if (awaiting.current) {
            awaiting.current = false;
            place();
        } if (refocus.current) {
            refocus.current = false;
            const node = current ? graph.byId.get(current) : undefined;
            if (node)
                flyTo(node);
        } if (!fitted.current) {
            frameGalaxy(900);
            fitted.current = true;
        } }} onNodeClick={open} onNodeHover={(node) => setHovered(node && targetOf(node) ? node.id : null)} onNodeDrag={carry} onNodeDragEnd={drop} onBackgroundClick={() => setSelected(null)} enablePointerInteraction showPointerCursor={(node) => Boolean(node && targetOf(node as Star))}/>}
    <div className="knowledge-map-legend">
      <nav className="knowledge-map-crumbs" aria-label="Poziom mapy">
        {!graph.single && <button className={trailPath.length ? "" : "is-here"} onClick={() => goTo([])}>Baza danych</button>}
        {trailPath.map((id, index) => <span key={id}>{(index > 0 || !graph.single) && <ChevronRight size={13}/>}<button className={index === trailPath.length - 1 ? "is-here" : ""} onClick={() => goTo(trailPath.slice(0, index + 1))}>{graph.byId.get(id)?.label}</button></span>)}
      </nav>
      {options.length > 0 && <span className="knowledge-map-options">{options.map((node) => <button key={node.id} onClick={() => open(node)}><i style={{ background: colorOf(node) }}/>{node.label}<small>{countOf(node.id)}</small></button>)}</span>}
      <button onClick={spreadOut} title="Rozsuń o 10% elementy, które można kliknąć na tym poziomie"><Maximize2 size={11}/>Oddal jednostki</button>
      {atLeaves && <button className={titles ? "is-on" : ""} onClick={() => setTitles((value) => !value)} title="Pokaż albo ukryj tytuły wpisów w tej grupie">{titles ? <EyeOff size={11}/> : <Eye size={11}/>}{titles ? "Ukryj tytuły" : "Pokaż tytuły"}</button>}
      {moved && <button onClick={() => setLayout({})} title="Zapomnij zapisany układ i pozwól gwiazdom ułożyć się od nowa"><RotateCcw size={11}/>Przywróć układ</button>}
    </div>
    {!webgl && <div className="knowledge-map-empty"><Orbit size={26}/><strong>Ta przeglądarka nie wyświetla grafiki 3D</strong><p>Mapa wymaga WebGL. Włącz przyspieszenie sprzętowe w ustawieniach przeglądarki albo użyj widoku Lista.</p></div>}
    {webgl && notes.length === 0 && <div className="knowledge-map-empty"><Orbit size={26}/><strong>Galaktyka jest jeszcze pusta</strong><p>Dodaj notatkę, a pojawi się jako gwiazda przy swoim obszarze. W treści wpisz [[Tytuł innej notatki]] albo #temat, aby je połączyć.</p></div>}
    {selected && <aside className="knowledge-map-card">
      <button className="icon-button" onClick={() => goTo(trailPath)} aria-label="Zamknij"><X size={14}/></button>
      <span className="soft-tag">{selected.kind === "tag" ? "Temat" : selected.category}</span>
      <h3>{selected.label}</h3>
      {selected.note && <><small>{selected.note.date}</small><p>{selected.note.note || "Ta notatka nie ma jeszcze treści."}</p><button className="secondary-button compact-button" onClick={() => { const id = selected.note?.id; setSelected(null); if (id)
            onEdit(id); }}><Pencil size={13}/>{editLabel}</button></>}
      {related.length > 0 && <div className="knowledge-map-related"><b>Powiązane ({related.length})</b>{related.map((node) => <button key={node.id} onClick={() => open(node)}>{node.label}</button>)}</div>}
    </aside>}
  </div>;
}
