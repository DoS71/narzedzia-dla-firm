import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuickNotes } from "./QuickNotes";
import { AlertTriangle, ArrowLeft, ChevronDown, Dices, Minus, Pencil, Target, ArrowRight, CalendarDays, Check, ClipboardCopy, Download, FileText, Film, KanbanSquare, LayoutGrid, Network, Package, Plus, ShieldCheck, Trash2, TrendingUp, Upload, X } from "lucide-react";
import { Empty, Header } from "./WorkspacePages";
import { DataScopeContext, loadBlob, newId, saveBlob, useStoredState } from "./store";
import { EpisodeYouTubeResults } from "./EpisodeYouTubeResults";
import { formatClock, formatNumber, useYouTubeData, youtubeVideoId, type YtWindow } from "./youtubeData";
import { OwnerPick } from "./OwnerPick";
import { octopusChapters } from "./octopusChapters";
const fiveSignsMd = "";
const parcelCardMd = "";
const aiAnimationsMd = "";
const automationCardMd = "";
import { useStageOwners, useTeamMembers } from "./team";
import { addWeeks, isApproved, feelingTypes, funnelMemory, areaTopics, octopusAreas8, panelOsExampleArm, panelOsExampleTopic, moveDateToWeek, weekMonday, weekOfDate, codexPackage, cardMatchesTitle, parseAnimations, contentFormats, demoEpisodes, topicCards, topicFormatIdeas, formatExamples, downloadText, episodeToMarkdown, formatColor, isoWeek, markdownToEpisode, missingToLeave, newEpisode, starterEpisodes, starterOctopus, starterTopics, statusIndex, statuses, utmLink, weekRange, type ContentFormat, type Episode, type FeelingTitle, type Metrics, type Octopus, type Status, type Tentacle, type Topic, type WebsiteVisits, } from "./contentFormat";
import "./content-studio-upgrade.css";
import { CardFilterBar, EpisodeBrowser } from "./EpisodeBrowser";
import { emptyCardFilters, filterCards, type CardFilters, type CardLayout } from "./cardFilters";
import "./octopus.css";
import { OctopusBuilder } from "./OctopusBuilder";
type View = "osmiornica" | "tworzenie" | "tablica" | "karty" | "kalendarz" | "wyniki";
const views: {
    id: View;
    label: string;
    icon: typeof Film;
}[] = [
    { id: "osmiornica", label: "Ośmiornica", icon: LayoutGrid }, { id: "tworzenie", label: "Tworzenie Ośmiornicy", icon: Network }, { id: "tablica", label: "Tablica", icon: KanbanSquare }, { id: "karty", label: "Karta odcinka", icon: FileText },
    { id: "kalendarz", label: "Kalendarz", icon: CalendarDays }, { id: "wyniki", label: "Wyniki", icon: TrendingUp },
];
const defaultOctopus = starterOctopus;
const normalizeOctopus = (value: Octopus): Octopus => ({
    ...value,
    czym_sie_zajmuje: value.czym_sie_zajmuje ?? value.glowa ?? "",
    idealny_klient: value.idealny_klient ?? "",
    co_chce_osiagnac: value.co_chce_osiagnac ?? "",
    macki: (value.macki ?? []).map((item) => ({ ...item, receptory: item.receptory ?? { odczucia: "", zalezy: "", obiekcje: "" }, produkty: item.produkty ?? [] })),
});
const tentacleLabel = (octopus: Octopus, id: string) => { const index = octopus.macki.findIndex((item) => item.id === id); return index < 0 ? "bez ramienia" : octopus.macki[index].nazwa || `Ramię ${index + 1}`; };
const statusLabel = (status: Status) => statuses[statusIndex(status)].label;
type NewCardFields = {
    tytul_roboczy: string;
    tydzien: string;
    mackaId: string;
    temat: string;
    tematId?: string;
    problem_odbiorcy: string;
    formatTresci?: ContentFormat;
    pomyslTytul?: string;
};
export function ContentStudioPage() {
    const [view, setView] = useState<View>("osmiornica");
    const [kind, setKind] = useState<"filmy" | "shorty">("filmy");
    const [storedOctopus, setStoredOctopus] = useStoredState<Octopus>("tresci:osmiornica", defaultOctopus);
    const [storedShorts, setStoredShorts] = useStoredState<Octopus>("tresci:osmiornica-shorty", defaultOctopus);
    const octopus = normalizeOctopus(storedOctopus);
    const setOctopus = useCallback((next: Octopus | ((current: Octopus) => Octopus)) => setStoredOctopus((current) => typeof next === "function" ? next(normalizeOctopus(current)) : next), [setStoredOctopus]);
    const setShorts = (next: Octopus | ((current: Octopus) => Octopus)) => setStoredShorts((current) => typeof next === "function" ? next(normalizeOctopus(current)) : next);
    const scope = useContext(DataScopeContext);
    const [topics, setTopics, topicsReady] = useStoredState<Topic[]>("tresci:tematy", starterTopics);
    const [, setQuickNotes, quickReady] = useQuickNotes();
    const [topicsMoved, setTopicsMoved, movedReady] = useStoredState<boolean>("tresci:tematy-do-notatek-2026-10-11", false);
    useEffect(() => {
        if (scope === "demo" || !topicsReady || !quickReady || !movedReady || topicsMoved)
            return;
        setTopicsMoved(true);
        if (!topics.length)
            return;
        const now = new Date().toISOString();
        const arms = [...new Set(topics.map((topic) => topic.mackaId))];
        const notes = arms.map((armId, index) => {
            const list = topics.filter((topic) => topic.mackaId === armId);
            return { id: `osmiornica-${armId}-${index}`, kind: "pisemna" as const, title: `Tematy z ośmiornicy — ${tentacleLabel(normalizeOctopus(storedOctopus), armId)} (${list.length})`, createdAt: now,
                text: list.map((topic) => `• ${topic.tytul}${topic.problem ? ` — ${topic.problem}` : ""} [${topic.format ?? "obserwacje"}, ${topic.priorytet}, ${topic.status}]`).join("\n") };
        });
        setQuickNotes((current) => [...notes, ...current.filter((note) => !note.id.startsWith("osmiornica-"))]);
        setTopics(() => []);
    }, [scope, topicsReady, quickReady, movedReady, topicsMoved, topics, storedOctopus, setQuickNotes, setTopics, setTopicsMoved]);
    const [shortTopics, setShortTopics, shortTopicsReady] = useStoredState<Topic[]>("tresci:tematy-shorty", []);
    const [episodes, setEpisodes, episodesReady] = useStoredState<Episode[]>("tresci:odcinki", scope === "demo" ? demoEpisodes : starterEpisodes);
    useEffect(() => {
        if (!episodesReady || !episodes.some((item) => item.data_publikacji && weekOfDate(item.data_publikacji) !== item.tydzien))
            return;
        setEpisodes((current) => current.map((item) => item.data_publikacji && weekOfDate(item.data_publikacji) !== item.tydzien ? { ...item, tydzien: weekOfDate(item.data_publikacji) } : item));
    }, [episodesReady, episodes, setEpisodes]);
    const moveEpisode = (id: string, week: string) => setEpisodes((current) => current.map((item) => item.id === id ? { ...item, tydzien: week, data_publikacji: item.data_publikacji ? moveDateToWeek(item.data_publikacji, week) : "" } : item));
    const [exampleDone, setExampleDone, exampleReady] = useStoredState<boolean>("tresci:przyklad-panel-os-2026-10-11", false);
    const seeded = useRef(false);
    useEffect(() => {
        if (scope === "demo" || !exampleReady || exampleDone || !topicsReady || !topicsMoved || !episodesReady || seeded.current)
            return;
        seeded.current = true;
        setExampleDone(true);
        const film = episodes.find((item) => /prezentacja panelu/i.test(item.tytul_roboczy));
        let arm = octopus.macki.find((item) => /narzędzi/i.test(item.nazwa)) ?? octopus.macki.find((item) => item.id === film?.mackaId);
        if (!arm && octopus.macki.length < 8) {
            const added = { id: `ramie-${newId()}`, ...panelOsExampleArm, receptory: { odczucia: "", zalezy: "", obiekcje: "" }, produkty: ["panel OS"] };
            setOctopus((current) => ({ ...current, macki: [...current.macki, added] }));
            arm = added;
        }
        if (!arm)
            arm = octopus.macki[0];
        if (!arm)
            return;
        const armId = arm.id;
        setTopics((current) => current.some((item) => item.id === panelOsExampleTopic.id) ? current : [...current, { ...panelOsExampleTopic, mackaId: armId, odcinekId: film?.id, status: film ? "ma kartę" : "wybrany" }]);
        if (film && film.mackaId !== armId)
            setEpisodes((current) => current.map((item) => item.id === film.id ? { ...item, mackaId: armId } : item));
    }, [scope, exampleReady, exampleDone, topicsReady, topicsMoved, episodesReady, episodes, octopus, setOctopus, setTopics, setEpisodes, setExampleDone]);
    const [areas8Done, setAreas8Done, areas8Ready] = useStoredState<boolean>("tresci:obszary-8-2026-10-12", false);
    const [badImport, , badImportReady] = useStoredState<boolean>("tresci:obszary-2026-10-12", false);
    const areas8Seeded = useRef(false);
    useEffect(() => {
        if (scope === "demo" || !areas8Ready || areas8Done || !badImportReady || !exampleDone || !topicsReady || !episodesReady || areas8Seeded.current)
            return;
        areas8Seeded.current = true;
        setAreas8Done(true);
        const renamed: Record<string, string> = { "Sklepy i integracje": octopusAreas8[1].nazwa, Automatyzacje: octopusAreas8[2].nazwa, "Narzędzia dla firmy e-commerce": octopusAreas8[7].nazwa };
        const pool = [...octopus.macki];
        const found: (Tentacle | undefined)[] = octopusAreas8.map((area) => pool.find((arm) => arm.nazwa.trim() === area.nazwa));
        if (badImport)
            octopusAreas8.forEach((area, index) => { found[index] ??= pool.find((arm) => renamed[arm.nazwa] === area.nazwa && !found.includes(arm)); });
        octopusAreas8.forEach((area, index) => { found[index] ??= pool.find((arm) => area.klucz.test(arm.nazwa) && !found.includes(arm)); });
        const arms: Tentacle[] = octopusAreas8.map((area, index) => {
            const arm = found[index];
            const repair = !arm || (badImport && renamed[arm.nazwa] === area.nazwa);
            return arm && !repair ? { ...arm, uwagi: area.uwagi || arm.uwagi }
                : { id: arm?.id ?? `ramie-${newId()}`, receptory: arm?.receptory ?? { odczucia: "", zalezy: "", obiekcje: "" }, nazwa: area.nazwa, problem: area.problem, produkty: area.produkty, uwagi: area.uwagi };
        });
        const rest = pool.filter((arm) => !found.includes(arm));
        setOctopus((current) => ({ ...current, macki: [...arms, ...rest] }));
        setTopics((current) => {
            const kept = current.filter((topic) => !(topic.id.startsWith("obszar-") && topic.status === "pomysł"));
            const known = new Set(kept.map((topic) => `${topic.mackaId}|${topic.tytul.trim().toLowerCase()}`));
            const added = octopusAreas8.flatMap((area, index) => areaTopics(area, index, arms[index].id)
                .filter((topic) => topic.zrodlo !== "Dawid — zatwierdzone" && !known.has(`${topic.mackaId}|${topic.tytul.trim().toLowerCase()}`)));
            return [...kept.map((topic) => topic.id === panelOsExampleTopic.id ? { ...topic, mackaId: arms[7].id } : topic), ...added];
        });
        const film = topics.find((topic) => topic.id === panelOsExampleTopic.id)?.odcinekId;
        if (film)
            setEpisodes((current) => current.map((item) => item.id === film ? { ...item, mackaId: arms[7].id } : item));
    }, [scope, areas8Ready, areas8Done, badImport, badImportReady, exampleDone, topicsReady, episodesReady, octopus, topics, setOctopus, setTopics, setEpisodes, setAreas8Done]);
    const [formatsDone, setFormatsDone, formatsReady] = useStoredState<boolean>("tresci:karty-formaty-2026-10-13", false);
    const formatsSeeded = useRef(false);
    useEffect(() => {
        if (scope === "demo" || !formatsReady || formatsDone || !areas8Done || !topicsReady || !episodesReady || formatsSeeded.current)
            return;
        formatsSeeded.current = true;
        setFormatsDone(true);
        const linked = new Map([...topics, ...shortTopics].filter((topic) => topic.odcinekId).map((topic) => [topic.odcinekId!, topic]));
        setEpisodes((current) => current.map((item) => {
            if (/prezentacja panelu/i.test(item.tytul_roboczy))
                return { ...item, formatTresci: "przykłady", tematId: panelOsExampleTopic.id };
            const topic = linked.get(item.id);
            return topic ? { ...item, tematId: item.tematId || topic.id, formatTresci: item.formatTresci ?? topic.format } : item;
        }));
    }, [scope, formatsReady, formatsDone, areas8Done, topicsReady, episodesReady, topics, shortTopics, setEpisodes, setFormatsDone]);
    const [noShowDone, setNoShowDone, noShowReady] = useStoredState<boolean>("tresci:bez-prezentacyjnego-2026-10-13", false);
    useEffect(() => {
        if (scope === "demo" || !noShowReady || noShowDone || !formatsDone || !episodesReady)
            return;
        setNoShowDone(true);
        setEpisodes((current) => current.map((item) => (item.formatTresci as string) === "film prezentacyjny" ? { ...item, formatTresci: "przykłady" } : item));
    }, [scope, noShowReady, noShowDone, formatsDone, episodesReady, setEpisodes, setNoShowDone]);
    const [morningDone, setMorningDone, morningReady] = useStoredState<boolean>("tresci:panel-poranek-2026-10-13", false);
    useEffect(() => {
        if (scope === "demo" || !morningReady || morningDone || !noShowDone || !episodesReady)
            return;
        setMorningDone(true);
        setEpisodes((current) => current.map((item) => /prezentacja panelu/i.test(item.tytul_roboczy) && !item.pomyslTytul ? { ...item, formatTresci: "przykłady", pomyslTytul: "Mój poranek z panelem — co widzę na pulpicie" } : item));
    }, [scope, morningReady, morningDone, noShowDone, episodesReady, setEpisodes, setMorningDone]);
    const [chaptersDone, setChaptersDone, chaptersReady] = useStoredState<boolean>("tresci:rozdzialy-2026-10-13", false);
    const chaptersSeeded = useRef(false);
    useEffect(() => {
        if (scope === "demo" || !chaptersReady || chaptersDone || !areas8Done || !topicsReady || chaptersSeeded.current || octopus.macki.length < 8)
            return;
        chaptersSeeded.current = true;
        setChaptersDone(true);
        const low = (text: string) => text.trim().toLowerCase();
        setTopics((current) => current.map((topic) => {
            const row = octopusChapters.find(([area, n, , first]) => topic.id === `o8-${area}-${n}` || (topic.mackaId === octopus.macki[area - 1]?.id && low(topic.tytul) === low(first)));
            if (!row)
                return topic;
            const [, , chapter, first, feeling, format] = row;
            const list = topic.odczucia ?? [];
            const entry = list.find((item) => item.typ === feeling) ?? { typ: feeling, cytat: "", tytuly: [] };
            const withTitle = entry.tytuly.some((title) => low(title.tytul) === low(first)) ? entry : { ...entry, tytuly: [...entry.tytuly, { format, tytul: first }] };
            return { ...topic, tytul: low(topic.tytul) === low(first) ? chapter : topic.tytul,
                odczucia: [...list.filter((item) => item.typ !== feeling), withTitle].sort((a, b) => feelingTypes.indexOf(a.typ) - feelingTypes.indexOf(b.typ)) };
        }));
    }, [scope, chaptersReady, chaptersDone, areas8Done, topicsReady, octopus, setTopics, setChaptersDone]);
    const [automationCardDone, setAutomationCardDone, automationCardReady] = useStoredState<boolean>("tresci:karta-co-automatyzowac-2026-10-13", false);
    useEffect(() => {
        if (scope === "demo" || !automationCardReady || automationCardDone || !chaptersDone || !episodesReady || octopus.macki.length < 8)
            return;
        setAutomationCardDone(true);
        setEpisodes((current) => {
            const probe = markdownToEpisode(automationCardMd, octopus.macki);
            const low = (value: string) => value.trim().toLowerCase().replace(/\/proces/, "");
            const existing = current.find((item) => item.id === probe.id) ?? current.find((item) => low(item.tytul_roboczy) === low(probe.tytul_roboczy) || low(item.pomyslTytul ?? "") === low(probe.tytul_roboczy));
            const topic = topics.find((item) => item.id === "o8-3-1");
            if (existing) {
                const merged = markdownToEpisode(automationCardMd, octopus.macki, existing);
                return current.map((item) => item.id === existing.id ? { ...merged, id: existing.id, tydzien: existing.tydzien || merged.tydzien, status: existing.status, mackaId: existing.mackaId || merged.mackaId || topic?.mackaId || "", tematId: existing.tematId ?? merged.tematId, pomyslTytul: existing.pomyslTytul ?? merged.pomyslTytul } : item);
            }
            return [...current, { ...probe, mackaId: probe.mackaId || topic?.mackaId || "", tematId: topic?.id, pomyslTytul: "Po czym poznać, że daną pracę warto zautomatyzować" }];
        });
    }, [scope, automationCardReady, automationCardDone, chaptersDone, episodesReady, octopus, topics, setEpisodes, setAutomationCardDone]);
    const [fiveSignsDone, setFiveSignsDone, fiveSignsReady] = useStoredState<boolean>("tresci:karta-5-znakow-2026-10-17", false);
    useEffect(() => {
        if (scope === "demo" || !fiveSignsReady || fiveSignsDone || !automationCardDone || !episodesReady || octopus.macki.length < 8)
            return;
        setFiveSignsDone(true);
        setEpisodes((current) => {
            const low = (value: string) => value.trim().toLowerCase().replace(/\/proces/, "");
            const target = "po czym poznać, że daną pracę warto zautomatyzować";
            const existing = current.find((item) => item.id === "2026-w44-po-czym-poznac-ze-dana-prace-proces-wart") ?? current.find((item) => low(item.tytul_roboczy) === target || low(item.pomyslTytul ?? "") === target);
            if (!existing)
                return current;
            const merged = markdownToEpisode(fiveSignsMd, octopus.macki, existing);
            return current.map((item) => item.id === existing.id ? { ...merged, id: existing.id, tytul_roboczy: existing.tytul_roboczy, tydzien: existing.tydzien, status: existing.status, mackaId: existing.mackaId || merged.mackaId, tematId: existing.tematId, pomyslTytul: existing.pomyslTytul, formatTresci: existing.formatTresci } : item);
        });
    }, [scope, fiveSignsReady, fiveSignsDone, automationCardDone, episodesReady, octopus, setEpisodes, setFiveSignsDone]);
    const [animationsDone, setAnimationsDone, animationsReady] = useStoredState<boolean>("tresci:karta-animacje-ai-2026-10-17", false);
    useEffect(() => {
        if (scope === "demo" || !animationsReady || animationsDone || !fiveSignsDone || !episodesReady || octopus.macki.length < 8)
            return;
        setAnimationsDone(true);
        setEpisodes((current) => {
            const existing = current.find((item) => item.id === "2026-w44-po-czym-poznac-ze-dana-prace-proces-wart") ?? current.find((item) => item.tytul_yt.startsWith("5 znaków"));
            if (!existing)
                return current;
            const fresh = markdownToEpisode(fiveSignsMd, octopus.macki);
            const { styl, lista } = parseAnimations(aiAnimationsMd);
            const sceny = existing.sceny.map((scene, i) => (fresh.sceny[i] ? { ...scene, ekran: fresh.sceny[i].ekran } : scene));
            return current.map((item) => item.id === existing.id ? { ...existing, sceny, format: fresh.format, uwagi_montazowe: fresh.uwagi_montazowe, lista_ujec: fresh.lista_ujec, materialy: fresh.materialy, animacje: lista, animacjeStyl: styl } : item);
        });
    }, [scope, animationsReady, animationsDone, fiveSignsDone, episodesReady, octopus, setEpisodes, setAnimationsDone]);
    const [titleSyncDone, setTitleSyncDone, titleSyncReady] = useStoredState<boolean>("tresci:sync-tytul-5-znakow-2026-10-17", false);
    useEffect(() => {
        if (scope === "demo" || !titleSyncReady || titleSyncDone || !animationsDone || !episodesReady || !topicsReady)
            return;
        setTitleSyncDone(true);
        const card = episodes.find((item) => item.id === "2026-w44-po-czym-poznac-ze-dana-prace-proces-wart");
        if (!card?.tematId || !card.pomyslTytul || !card.tytul_roboczy.trim())
            return;
        const onlyIdea = { ...card, tytul_roboczy: "", tytul_yt: "" };
        const rename = (current: Topic[]) => current.map((topic) => topic.id !== card.tematId ? topic : { ...topic, odczucia: topic.odczucia?.map((feeling) => ({ ...feeling, tytuly: feeling.tytuly.map((item) => (cardMatchesTitle(onlyIdea, item.tytul) ? { ...item, tytul: card.tytul_roboczy.trim() } : item)) })) });
        setTopics(rename);
        setShortTopics(rename);
    }, [scope, titleSyncReady, titleSyncDone, animationsDone, episodesReady, topicsReady, episodes, setTopics, setShortTopics, setTitleSyncDone]);
    const [titlesMoved, setTitlesMoved, titlesMovedReady] = useStoredState<boolean>("tresci:tytuly-do-notatek-2026-10-17", false);
    const [noteList, setNoteList, noteListReady] = useStoredState<{
        id: string;
        title: string;
        updatedAt: string;
        createdAt: string;
        folderId?: string;
    }[]>("notatki:lista", []);
    const movingTitles = useRef(false);
    useEffect(() => {
        if (scope === "demo" || movingTitles.current || !titlesMovedReady || titlesMoved || !titleSyncDone || !topicsReady || !shortTopicsReady || !episodesReady || !noteListReady)
            return;
        movingTitles.current = true;
        const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const hasCard = (topic: Topic, title: string) => topicCards(topic, episodes).some((card) => cardMatchesTitle(card, title));
        const section = (heading: string, list: Topic[]) => {
            const blocks = list.map((topic) => {
                const feelings = (topic.odczucia ?? []).filter((feeling) => feeling.tytuly.some((title) => title.tytul.trim()));
                if (!feelings.length)
                    return "";
                return `<h3>${esc(topic.tytul)}</h3>` + feelings.map((feeling) => `<p><strong>${esc(feeling.typ.toUpperCase())}</strong>${feeling.cytat ? ` — ${esc(feeling.cytat)}` : ""}</p><ul>${feeling.tytuly.filter((title) => title.tytul.trim()).map((title) => `<li><strong>${esc(title.format)}</strong>: ${esc(title.tytul)}${hasCard(topic, title.tytul) ? " <em>(ma kartę — zostaje w Ośmiornicy)</em>" : ""}</li>`).join("")}</ul>`).join("");
            }).join("");
            return blocks ? `<h2>${esc(heading)}</h2>${blocks}` : "";
        };
        const areas = octopus.macki.map((arm) => section(arm.nazwa, topics.filter((topic) => topic.mackaId === arm.id))).join("");
        const loose = section("Bez obszaru", topics.filter((topic) => !octopus.macki.some((arm) => arm.id === topic.mackaId)));
        const shorts = section("Shorty", shortTopics);
        const html = `<p>Kopia wszystkich tytułów w formatach z Tworzenia Ośmiornicy z 17.10.2026, zanim zostały usunięte z panelu. Układ: obszar → przyssawka → odczucie → format: tytuł.</p>${areas}${loose}${shorts}`;
        const id = newId();
        const now = new Date().toISOString();
        const strip = (current: Topic[]) => current.map((topic) => topic.odczucia ? { ...topic, odczucia: topic.odczucia.map((feeling) => ({ ...feeling, tytuly: feeling.tytuly.filter((title) => title.tytul.trim() && hasCard(topic, title.tytul)) })) } : topic);
        saveBlob(`notatki:doc:${id}`, html).then(() => {
            setNoteList((current) => [{ id, title: "Ośmiornica — tytuły w formatach (kopia 17.10)", createdAt: now, updatedAt: now }, ...current]);
            setTopics(strip);
            setShortTopics(strip);
            setTitlesMoved(true);
        }).catch(() => { movingTitles.current = false; });
    }, [scope, titlesMovedReady, titlesMoved, titleSyncDone, topicsReady, shortTopicsReady, episodesReady, noteListReady, octopus, topics, shortTopics, episodes, setNoteList, setTopics, setShortTopics, setTitlesMoved]);
    const [feelingsMoved, setFeelingsMoved, feelingsMovedReady] = useStoredState<boolean>("tresci:odczucia-do-notatek-2026-10-17", false);
    const movingFeelings = useRef(false);
    useEffect(() => {
        if (scope === "demo" || movingFeelings.current || !feelingsMovedReady || feelingsMoved || !titlesMoved || !topicsReady || !shortTopicsReady || !episodesReady || !noteListReady)
            return;
        movingFeelings.current = true;
        const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const keep = (topic: Topic, feeling: {
            tytuly: {
                tytul: string;
            }[];
        }) => feeling.tytuly.some((title) => title.tytul.trim() && topicCards(topic, episodes).some((card) => cardMatchesTitle(card, title.tytul)));
        const section = (heading: string, list: Topic[]) => {
            const blocks = list.map((topic) => {
                const feelings = (topic.odczucia ?? []).filter((feeling) => feeling.cytat.trim());
                return feelings.length ? `<h3>${esc(topic.tytul)}</h3><ul>${feelings.map((feeling) => `<li><strong>${esc(feeling.typ)}</strong>: ${esc(feeling.cytat)}${keep(topic, feeling) ? " <em>(ma kartę — zostaje w Ośmiornicy)</em>" : ""}</li>`).join("")}</ul>` : "";
            }).join("");
            return blocks ? `<h2>${esc(heading)}</h2>${blocks}` : "";
        };
        const body = octopus.macki.map((arm) => section(arm.nazwa, topics.filter((topic) => topic.mackaId === arm.id))).join("")
            + section("Bez obszaru", topics.filter((topic) => !octopus.macki.some((arm) => arm.id === topic.mackaId))) + section("Shorty", shortTopics);
        const extra = `<hr><h1>Odczucia (cytaty) — kopia 17.10</h1><p>Układ: obszar → przyssawka → odczucie: cytat.</p>${body}`;
        const note = noteList.find((item) => item.title.startsWith("Ośmiornica — tytuły w formatach"));
        const id = note?.id ?? newId();
        const now = new Date().toISOString();
        const strip = (current: Topic[]) => current.map((topic) => topic.odczucia ? { ...topic, odczucia: topic.odczucia.filter((feeling) => keep(topic, feeling)) } : topic);
        (note ? loadBlob(`notatki:doc:${id}`) : Promise.resolve<string | null>(null)).then((old) => saveBlob(`notatki:doc:${id}`, `${old ?? ""}${extra}`)).then(() => {
            setNoteList((current) => note ? current.map((item) => item.id === id ? { ...item, title: "Ośmiornica — tytuły i odczucia (kopia 17.10)", updatedAt: now } : item) : [{ id, title: "Ośmiornica — tytuły i odczucia (kopia 17.10)", createdAt: now, updatedAt: now }, ...current]);
            setTopics(strip);
            setShortTopics(strip);
            setFeelingsMoved(true);
        }).catch(() => { movingFeelings.current = false; });
    }, [scope, feelingsMovedReady, feelingsMoved, titlesMoved, topicsReady, shortTopicsReady, episodesReady, noteListReady, noteList, octopus, topics, shortTopics, episodes, setNoteList, setTopics, setShortTopics, setFeelingsMoved]);
    const [parcelDone, setParcelDone, parcelReady] = useStoredState<boolean>("tresci:karta-gdzie-paczka-2026-10-18", false);
    useEffect(() => {
        if (scope === "demo" || !parcelReady || parcelDone || !episodesReady || !topicsReady || octopus.macki.length < 8)
            return;
        setParcelDone(true);
        const card = markdownToEpisode(parcelCardMd, octopus.macki);
        const { styl, lista } = parseAnimations(parcelCardMd);
        const topic = topics.find((item) => item.tytul.trim().toLowerCase() === card.temat.trim().toLowerCase());
        setEpisodes((current) => current.some((item) => item.id === card.id) ? current : [...current, { ...card, tematId: topic?.id, mackaId: card.mackaId || topic?.mackaId || "", animacje: lista, animacjeStyl: styl }]);
    }, [scope, parcelReady, parcelDone, episodesReady, topicsReady, octopus, topics, setEpisodes, setParcelDone]);
    const [firstPublicationWeek, setFirstPublicationWeek] = useStoredState("tresci:pierwszy-tydzien-v2", "2026-W42");
    const [websiteVisits, setWebsiteVisits] = useStoredState<WebsiteVisits>("tresci:odwiedziny", { poprzedni_tydzien: null, obecny_tydzien: null });
    const [selected, setSelected] = useState<string | null>(null);
    const [creating, setCreating] = useState<Partial<Episode> | null>(null);
    const [cameFrom, setCameFrom] = useState<View | null>(null);
    const openCard = (id: string) => { setCameFrom(view === "karty" ? cameFrom : view); setSelected(id); setView("karty"); requestAnimationFrame(() => document.querySelector(".content-studio")?.scrollIntoView({ block: "start" })); };
    const dive = (armId: string, topicId?: string) => { Object.assign(funnelMemory, { armId, topicId: topicId ?? "", level: topicId ? "temat" : "obszar" }); setView("tworzenie"); };
    const allTopics = useMemo(() => [...topics, ...shortTopics], [topics, shortTopics]);
    const createEpisode = (fields: NewCardFields) => {
        let episode = newEpisode(fields);
        if (episodes.some((item) => item.id === episode.id))
            episode = { ...episode, id: `${episode.id}-${newId().slice(0, 4)}` };
        episode = { ...episode, link_utm: utmLink(episode) };
        setEpisodes((current) => [...current, episode]);
        const mark = (current: Topic[]) => current.map((topic) => (topic.id === fields.tematId ? { ...topic, status: "ma kartę" as const } : topic));
        if (fields.tematId) {
            setTopics(mark);
            setShortTopics(mark);
        }
        setCreating(null);
        openCard(episode.id);
    };
    const renameFeelingTitles = (topicId: string, card: Episode, title: string) => {
        const rename = (current: Topic[]) => current.map((topic) => topic.id !== topicId ? topic : { ...topic, odczucia: topic.odczucia?.map((feeling) => ({ ...feeling, tytuly: feeling.tytuly.map((item) => (cardMatchesTitle(card, item.tytul) ? { ...item, tytul: title } : item)) })) });
        setTopics(rename);
        setShortTopics(rename);
    };
    const saveEpisode = (episode: Episode) => {
        const before = episodes.find((item) => item.id === episode.id);
        if (before && episode.tematId && episode.tytul_roboczy.trim() && before.tytul_roboczy.trim() !== episode.tytul_roboczy.trim())
            renameFeelingTitles(episode.tematId, before, episode.tytul_roboczy.trim());
        setEpisodes((current) => current.map((item) => (item.id === episode.id ? episode : item)));
    };
    const removeEpisode = (episode: Episode) => {
        if (!window.confirm(`Usunąć kartę „${episode.tytul_roboczy}”?`))
            return;
        setEpisodes((current) => current.filter((item) => item.id !== episode.id));
        const rest = episodes.filter((item) => item.id !== episode.id);
        const unlink = (current: Topic[]) => current.map((topic) => {
            const own = topic.odcinekId === episode.id ? { ...topic, odcinekId: undefined } : topic;
            return own !== topic || episode.tematId === topic.id ? { ...own, status: topicCards(own, rest).length ? "ma kartę" as const : "wybrany" as const } : topic;
        });
        setTopics(unlink);
        setShortTopics(unlink);
        setSelected(null);
    };
    return <div className="page workspace-page content-studio">
    <Header icon={Film} title="Ośmiornica" subtitle="Jeden film tygodniowo: temat → scenariusz (Claude) → nagranie (Dawid) → montaż (Claude) → publikacja → wyniki. Osoby przypiszesz na Tablicy i w karcie." action={<button className="primary-button" onClick={() => setCreating({})}><Plus size={15}/>Nowa karta</button>}/>
    <div className="pill-row studio-tabs">{views.map((item) => { const Icon = item.icon; return <button key={item.id} className={view === item.id ? "selected" : ""} onClick={() => { setView(item.id); setCameFrom(null); if (item.id === "karty")
        setSelected(null); }}><Icon size={13}/>{item.label}</button>; })}</div>
    {view === "osmiornica" && <div className="pill-row oc-kind">{(["filmy", "shorty"] as const).map((item) => <button key={item} className={kind === item ? "selected" : ""} onClick={() => setKind(item)}>{item === "filmy" ? "Filmy na YouTube" : "Shorty"}</button>)}</div>}
    {view === "osmiornica" && <OctopusView key={kind} octopus={kind === "filmy" ? octopus : normalizeOctopus(storedShorts)} setOctopus={kind === "filmy" ? setOctopus : setShorts} topics={kind === "filmy" ? topics : shortTopics} setTopics={kind === "filmy" ? setTopics : setShortTopics} episodes={episodes} onDive={kind === "filmy" ? dive : undefined} onMakeCard={(topic, idea) => setCreating(cardFromTopic(topic, episodes, idea))} onOpen={openCard}/>}
    {view === "tworzenie" && <OctopusBuilder octopus={octopus} setOctopus={setOctopus} topics={topics} setTopics={setTopics} episodes={episodes} onRelinkCard={(cardId, title) => setEpisodes((current) => current.map((item) => item.id === cardId ? { ...item, pomyslTytul: title } : item))} onOpen={openCard} onMakeCard={(topic, idea) => setCreating(cardFromTopic(topic, episodes, idea))}/>}
    {view === "tablica" && <BoardView episodes={episodes} octopus={octopus} topics={allTopics} onOpen={openCard} onSave={saveEpisode}/>}
    {view === "karty" && cameFrom && <button className="secondary-button compact-button oc-back" onClick={() => { setView(cameFrom); setCameFrom(null); }}><ArrowLeft size={14}/>Wróć do: {views.find((item) => item.id === cameFrom)?.label ?? "poprzedni widok"}</button>}
    {view === "karty" && <CardsView episodes={episodes} octopus={octopus} topics={allTopics} selected={selected} onSelect={setSelected} onSave={saveEpisode} onRemove={removeEpisode} onImport={(episode) => { setEpisodes((current) => (current.some((item) => item.id === episode.id) ? current.map((item) => (item.id === episode.id ? episode : item)) : [...current, episode])); setSelected(episode.id); }}/>}
    {view === "kalendarz" && <CalendarView episodes={episodes} firstPublicationWeek={firstPublicationWeek} onFirstPublicationWeek={setFirstPublicationWeek} onOpen={openCard} onMove={moveEpisode} onPlan={(week) => setCreating({ tydzien: week })}/>}
    {view === "wyniki" && <ResultsView episodes={episodes} octopus={octopus} websiteVisits={websiteVisits} onWebsiteVisits={setWebsiteVisits} onOpen={openCard}/>}
    {creating && <NewCardModal initial={creating} octopus={octopus} topics={allTopics} episodes={episodes} onClose={() => setCreating(null)} onCreate={createEpisode}/>}
  </div>;
}
function cardFromTopic(topic: Topic, episodes: Episode[], idea?: FeelingTitle): Partial<Episode> {
    const used = new Set(topicCards(topic, episodes).map((item) => item.formatTresci));
    const pick = idea ?? topicFormatIdeas(topic).find((item) => !used.has(item.format)) ?? { format: contentFormats.find((format) => !used.has(format)) ?? "obserwacje", tytul: topic.tytul };
    return { tytul_roboczy: pick.tytul, mackaId: topic.mackaId, temat: topic.tytul, tematId: topic.id, problem_odbiorcy: topic.problem, formatTresci: pick.format, pomyslTytul: idea?.tytul || undefined };
}
function NewCardModal({ initial, octopus, topics, episodes, onClose, onCreate }: {
    initial: Partial<Episode>;
    octopus: Octopus;
    topics: Topic[];
    episodes: Episode[];
    onClose: () => void;
    onCreate: (fields: NewCardFields) => void;
}) {
    const [topicId, setTopicId] = useState(initial.tematId ?? "");
    const [format, setFormat] = useState<ContentFormat | "">(initial.formatTresci ?? "");
    const [title, setTitle] = useState(initial.tytul_roboczy ?? "");
    const [arm, setArm] = useState(initial.mackaId ?? "");
    const [topicText, setTopicText] = useState(initial.temat ?? "");
    const [problem, setProblem] = useState(initial.problem_odbiorcy ?? "");
    const topic = topics.find((item) => item.id === topicId);
    const done = topic ? topicCards(topic, episodes) : [];
    const ideas = topic ? topicFormatIdeas(topic) : [];
    const suggested = (next: ContentFormat | "", source = topic) => (source && next ? topicFormatIdeas(source).find((item) => item.format === next)?.tytul : undefined);
    const changeFormat = (next: ContentFormat | "") => { if (!title.trim() || title === suggested(format) || title === topic?.tytul)
        setTitle(suggested(next) ?? topic?.tytul ?? title); setFormat(next); };
    const changeTopic = (id: string) => {
        const next = topics.find((item) => item.id === id);
        setTopicId(id);
        if (!next)
            return;
        const card = cardFromTopic(next, episodes);
        setArm(next.mackaId);
        setTopicText(next.tytul);
        setProblem(next.problem);
        setFormat(card.formatTresci ?? "");
        setTitle(card.tytul_roboczy ?? next.tytul);
    };
    return <div className="modal-layer" onMouseDown={onClose}><form className="form-modal" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            if (!title.trim())
                return;
            onCreate({ tytul_roboczy: title.trim(), tydzien: String(form.get("week") || isoWeek()), mackaId: arm, temat: topicText.trim(), tematId: topicId || undefined, problem_odbiorcy: problem.trim(), formatTresci: format || undefined, pomyslTytul: initial.pomyslTytul });
        }}>
    <div className="form-modal-head"><h3>Nowa karta odcinka</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    <div className="form-row"><label>Temat z ośmiornicy<select value={topicId} onChange={(event) => changeTopic(event.target.value)}><option value="">— bez tematu —</option>{octopus.macki.map((item, index) => { const list = topics.filter((entry) => entry.mackaId === item.id); return list.length ? <optgroup key={item.id} label={item.nazwa || `Ramię ${index + 1}`}>{list.map((entry) => <option key={entry.id} value={entry.id}>{entry.tytul}</option>)}</optgroup> : null; })}</select></label>
      <label>Format treści<select value={format} onChange={(event) => changeFormat(event.target.value as ContentFormat | "")}><option value="">— bez formatu —</option>{contentFormats.map((item) => <option key={item} value={item}>{item}{done.some((card) => card.formatTresci === item) ? " ✓ już jest" : ideas.some((idea) => idea.format === item) ? " • z odczuć" : ""}</option>)}</select></label></div>
    {topic && <div className="oc-modal-formats"><small>Z tego tematu: {done.length ? done.length === 1 ? "1 karta" : `${done.length} karty` : "jeszcze nic"}</small>{done.map((card) => <span key={card.id} className="oc-card-chip is-done">{card.formatTresci ?? "bez formatu"}</span>)}
      {ideas.filter((idea) => !done.some((card) => card.formatTresci === idea.format)).slice(0, 6).map((idea) => <button type="button" key={`${idea.format}-${idea.tytul}`} className={`oc-card-chip is-idea ${format === idea.format && title === idea.tytul ? "is-on" : ""}`} title={idea.tytul} onClick={() => { setFormat(idea.format); setTitle(idea.tytul); }}>+ {idea.format}</button>)}</div>}
    <label>Tytuł roboczy<input name="title" autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder={format ? formatExamples[format] : ""} required/></label>
    <div className="form-row"><label>Tydzień publikacji<input name="week" defaultValue={initial.tydzien ?? addWeeks(isoWeek(), 2)} placeholder="2026-W41" pattern="\d{4}-W\d{2}" required/></label>
      <label>Ramię<select value={arm} onChange={(event) => setArm(event.target.value)}><option value="">— bez ramienia —</option>{octopus.macki.map((item, index) => <option key={item.id} value={item.id}>{item.nazwa || `Ramię ${index + 1}`}</option>)}</select></label></div>
    {!topic && <label>Temat<input value={topicText} onChange={(event) => setTopicText(event.target.value)}/></label>}
    <label>Problem odbiorcy (jednym zdaniem, jego słowami)<input value={problem} onChange={(event) => setProblem(event.target.value)}/></label>
    <p className="tiny-note">Jeden temat → wiele treści: każda karta to ten sam temat w innym formacie. Karta startuje w statusie „scenariusz” — teraz ruch Claude.</p>
    <div className="form-actions"><button type="button" className="secondary-button" onClick={onClose}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Utwórz kartę</button></div>
  </form></div>;
}
type OcStep = Topic["status"];
const ocSteps: OcStep[] = ["pomysł", "wybrany", "ma kartę"];
const ocTone: Record<OcStep, string> = { pomysł: "grey", wybrany: "blue", "ma kartę": "green" };
const ocSlots = ["n", "ne", "e", "se", "s", "sw", "w", "nw"] as const;
const ocOrder: Record<number, number[]> = { 5: [0, 2, 4, 5, 7], 6: [0, 1, 2, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6], 8: [0, 1, 2, 3, 4, 5, 6, 7] };
const ocPoint: Record<(typeof ocSlots)[number], [
    number,
    number
]> = { nw: [16, 16], n: [50, 12], ne: [84, 16], e: [88, 50], se: [84, 84], s: [50, 88], sw: [16, 84], w: [12, 50] };
const ocSources = ["BOK", "Komentarze", "Pytania z Allegro", "Reklamacje", "Własna obserwacja"];
function OctopusView({ octopus, setOctopus, topics, setTopics, episodes, onMakeCard, onOpen, onDive }: {
    onDive?: (armId: string, topicId?: string) => void;
    octopus: Octopus;
    setOctopus: (next: Octopus | ((current: Octopus) => Octopus)) => void;
    topics: Topic[];
    setTopics: (next: (current: Topic[]) => Topic[]) => void;
    episodes: Episode[];
    onMakeCard: (topic: Topic, idea?: FeelingTitle) => void;
    onOpen: (id: string) => void;
}) {
    const [editing, setEditing] = useState<string | "head" | null>(null);
    const [adding, setAdding] = useState<string | null>(null);
    const [stepFilter, setStepFilter] = useState<OcStep | "wszystko">("wszystko");
    const [pick, setPick] = useState<string | null>(null);
    const arms = octopus.macki;
    const order = ocOrder[arms.length] ?? ocOrder[8];
    const stats = (mackaId: string) => { const list = episodes.filter((item) => item.mackaId === mackaId); return { topics: topics.filter((topic) => topic.mackaId === mackaId).length, recorded: list.filter((item) => statusIndex(item.status) >= statusIndex("montaż")).length, published: list.filter((item) => statusIndex(item.status) >= statusIndex("opublikowane")).length }; };
    const fewest = Math.min(...arms.map((arm) => stats(arm.id).topics));
    const cardsOf = (topic: Topic) => topicCards(topic, episodes);
    const stepOf = (topic: Topic): OcStep => (cardsOf(topic).length ? "ma kartę" : topic.status === "ma kartę" ? "wybrany" : topic.status);
    const totals = Object.fromEntries(ocSteps.map((step) => [step, topics.filter((topic) => stepOf(topic) === step).length])) as Record<OcStep, number>;
    const cardCount = topics.reduce((sum, topic) => sum + cardsOf(topic).length, 0);
    const picked = topics.find((topic) => topic.id === pick);
    const label = (id: string) => tentacleLabel(octopus, id);
    const addArm = () => setOctopus((current) => current.macki.length >= 8 ? current : ({ ...current, macki: [...current.macki, { id: `ramie-${newId()}`, nazwa: "Nowy obszar", problem: "", receptory: { odczucia: "", zalezy: "", obiekcje: "" }, produkty: [] }] }));
    const removeArm = () => {
        const last = arms.at(-1);
        if (!last || arms.length <= 5)
            return;
        if (topics.some((topic) => topic.mackaId === last.id)) {
            window.alert("Najpierw usuń albo przenieś przyssawki z ostatniego ramienia.");
            return;
        }
        setOctopus((current) => ({ ...current, macki: current.macki.slice(0, -1) }));
    };
    const suggest = () => {
        const open = topics.filter((topic) => stepOf(topic) !== "ma kartę");
        if (!open.length) {
            setPick(null);
            window.alert("Brak wolnych tematów — dodaj przyssawki do ramion.");
            return;
        }
        const rank = { wysoki: 0, średni: 1, niski: 2 };
        const sorted = [...open].sort((a, b) => stats(a.mackaId).recorded - stats(b.mackaId).recorded || rank[a.priorytet] - rank[b.priorytet] || Math.random() - 0.5);
        setPick(sorted[0].id);
    };
    const toggle = (topic: Topic) => { if (stepOf(topic) !== "ma kartę")
        setTopics((current) => current.map((item) => (item.id === topic.id ? { ...item, status: item.status === "pomysł" ? "wybrany" : "pomysł" } : item))); };
    return <>
    <div className="oc-toolbar">
      <div className="oc-totals">{ocSteps.map((step) => <button key={step} className={`oc-total ${stepFilter === step ? "is-on" : ""}`} onClick={() => setStepFilter((current) => (current === step ? "wszystko" : step))}><i className={`oc-dot ${ocTone[step]}`}/><b>{totals[step]}</b><span>{step}</span></button>)}
        <span className="oc-total" title="Karty odcinków zrobione z tematów — jeden temat może mieć kilka treści w różnych formatach"><FileText size={12}/><b>{cardCount}</b><span>treści</span></span></div>
      <div className="oc-tools">
        <button className="secondary-button compact-button" onClick={suggest}><Dices size={14}/>Temat na dziś</button>
        <span className="oc-arms"><span>Ramiona</span><button onClick={removeArm} disabled={arms.length <= 5} aria-label="Usuń ostatnie ramię"><Minus size={13}/></button><b>{arms.length}</b><button onClick={addArm} disabled={arms.length >= 8} aria-label="Dodaj ramię"><Plus size={13}/></button></span>
      </div>
    </div>
    {picked && <div className="oc-pick"><Target size={16}/><div><small>Temat na dziś · {label(picked.mackaId)}</small><strong>{picked.tytul}</strong>{picked.problem && <p>{picked.problem}</p>}</div>
      <button className="secondary-button compact-button" onClick={() => onMakeCard(picked)}>Zrób kartę</button><button className="icon-button" onClick={() => setPick(null)} aria-label="Zamknij"><X size={14}/></button></div>}

    <div className="oc-stage">
      <svg className="oc-tentacles" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {arms.map((arm, index) => { const [x, y] = ocPoint[ocSlots[order[index]]]; const bend = index % 2 ? 7 : -7; return <path key={arm.id} d={`M50 50 Q ${(50 + x) / 2 + bend} ${(50 + y) / 2 - bend} ${x} ${y}`}/>; })}
      </svg>
      <button className="oc-head" onClick={() => setEditing("head")}>
        <span className="oc-kicker">Głowa · odbiorca</span>
        <span><small>Czym się zajmuję</small><strong>{octopus.czym_sie_zajmuje || "Uzupełnij"}</strong></span>
        <span><small>Idealny klient</small><strong>{octopus.idealny_klient || "Uzupełnij"}</strong></span>
        <span><small>Co chce osiągnąć</small><strong>{octopus.co_chce_osiagnac || "Uzupełnij"}</strong></span>
        <span className="oc-head-edit"><Pencil size={12}/>edytuj</span>
      </button>
      {arms.map((arm, index) => {
            const stat = stats(arm.id);
            const list = topics.filter((topic) => topic.mackaId === arm.id && (stepFilter === "wszystko" || stepOf(topic) === stepFilter));
            const lonely = topics.length > 0 && stat.topics === fewest;
            const films = episodes.filter((item) => item.mackaId === arm.id && !topics.some((topic) => cardsOf(topic).includes(item)));
            return <section key={arm.id} className={`oc-arm slot-${ocSlots[order[index]]} ${lonely ? "is-lonely" : ""}`}>
          <header>
            <button className="oc-arm-title" onClick={() => setEditing(arm.id)}><b>{index + 1}</b><span>{arm.nazwa || `Ramię ${index + 1}`}</span><Pencil size={12}/></button>
            <span className="oc-arm-count" title="przyssawki · nagrane · opublikowane">{stat.topics} · {stat.recorded} · {stat.published}</span>
            <span className="oc-arm-cards" title="karty odcinków / tytuły w formatach w tym ramieniu">{(() => { const armTopics = topics.filter((topic) => topic.mackaId === arm.id); const cards = armTopics.reduce((sum, topic) => sum + cardsOf(topic).length, 0); const titles = armTopics.reduce((sum, topic) => sum + (topic.odczucia ?? []).reduce((acc, entry) => acc + entry.tytuly.filter((title) => title.tytul.trim()).length, 0), 0); return `${cards}/${Math.max(cards, titles)} kart`; })()}</span>
            {onDive && <button className="icon-button" onClick={() => onDive(arm.id)} title="Otwórz obszar w lejku"><ArrowRight size={14}/></button>}
          </header>
          {arm.problem ? <p className="oc-arm-desc">{arm.problem}</p> : <p className="oc-arm-desc is-empty">Kliknij nazwę i opisz obszar oraz problem odbiorcy.</p>}
          <div className="oc-receptors">
            <span title={arm.receptory?.odczucia || "Uzupełnij odczucia"} className={arm.receptory?.odczucia ? "" : "is-empty"}>odczucia</span>
            <span title={arm.receptory?.zalezy || "Uzupełnij"} className={arm.receptory?.zalezy ? "" : "is-empty"}>zależy</span>
            <span title={arm.receptory?.obiekcje || "Uzupełnij obiekcje"} className={arm.receptory?.obiekcje ? "" : "is-empty"}>obiekcje</span>
          </div>
          {(arm.produkty?.length ?? 0) > 0 && <div className="oc-products"><small>prowadzi do</small>{arm.produkty?.map((product) => <span key={product}>{product}</span>)}</div>}
          {arm.uwagi && <p className="oc-arm-note">{arm.uwagi}</p>}
          {lonely && <p className="oc-lonely">Najmniej tematów — dorzuć tu przyssawkę.</p>}
          {list.length > 0 && <ul className="oc-suckers oc-suckers--scroll">{list.map((topic) => <li key={topic.id} className={`${pick === topic.id ? "is-picked" : ""} ${isApproved(topic) ? "is-approved" : ""}`}>
            {stepOf(topic) !== "ma kartę" && <button className={`oc-step ${ocTone[stepOf(topic)]}`} onClick={() => toggle(topic)} title={stepOf(topic) === "ma kartę" ? "Z tematu są już treści" : "Kliknij: pomysł ↔ wybrany"}>{stepOf(topic)}</button>}
            <div className="oc-sucker-main">
              {onDive ? <button type="button" className="oc-sucker-open" onClick={() => onDive(topic.mackaId, topic.id)} title="Otwórz przyssawkę: odczucia i karty odcinków">
                <strong><i className={`oc-prio ${topic.priorytet}`} title={`priorytet: ${topic.priorytet}`}/>{topic.tytul}</strong>
                <small><span className="oc-feel-meter">{feelingTypes.map((type) => { const entry = topic.odczucia?.find((item) => item.typ === type); return <i key={type} className={entry && (entry.cytat.trim() || entry.tytuly.some((title) => title.tytul.trim())) ? "is-on" : ""}/>; })}</span>{(topic.odczucia ?? []).filter((item) => item.cytat.trim() || item.tytuly.some((title) => title.tytul.trim())).length}/10 odczuć{` · ${cardsOf(topic).length}/${Math.max(cardsOf(topic).length, (topic.odczucia ?? []).reduce((sum, entry) => sum + entry.tytuly.filter((title) => title.tytul.trim()).length, 0))} kart`}</small>
              </button> : <>
              <strong><i className={`oc-prio ${topic.priorytet}`} title={`priorytet: ${topic.priorytet}`}/>{topic.tytul}</strong>
              <small>{topic.zrodlo || "własna obserwacja"}{cardsOf(topic).length > 0 && ` · ${cardsOf(topic).length} ${cardsOf(topic).length === 1 ? "treść" : "treści"}`}</small>
              <FormatChips topic={topic} cards={cardsOf(topic)} onOpen={onOpen} onMake={(idea) => onMakeCard(topic, idea)}/></>}
              {onDive && cardsOf(topic).some((card) => statusIndex(card.status) < statusIndex("opublikowane")) && <span className="oc-formats">{cardsOf(topic).filter((card) => statusIndex(card.status) < statusIndex("opublikowane")).map((card) => <button key={card.id} className={`oc-card-chip is-done ${statusIndex(card.status) >= statusIndex("opublikowane") ? "is-live" : ""}`} onClick={() => onOpen(card.id)} title={`${card.tytul_roboczy} — ${statusLabel(card.status)}`}><FileText size={10}/>{card.formatTresci ?? "bez formatu"}<em>{statusLabel(card.status)}</em></button>)}</span>}
            </div>
            <span className="oc-sucker-actions">
              <label className="oc-approve" title={isApproved(topic) ? "Zatwierdzony przez Ciebie" : "Sprawdziłem i zatwierdzam ten temat"}><input type="checkbox" checked={isApproved(topic)} onChange={(event) => setTopics((current) => current.map((item) => item.id === topic.id ? { ...item, zatwierdzony: event.target.checked } : item))}/></label>
              <button className="icon-button" onClick={() => onMakeCard(topic)} title="Nowa treść z tego tematu (w kolejnym formacie)"><Plus size={13}/></button>
              <button className="icon-button" onClick={() => { if (!cardsOf(topic).length || window.confirm("Temat ma karty odcinków — usunąć samą przyssawkę? Karty zostaną."))
                        setTopics((current) => current.filter((item) => item.id !== topic.id)); }} aria-label="Usuń przyssawkę"><Trash2 size={13}/></button>
            </span>
          </li>)}</ul>}
          {films.length > 0 && <ul className="oc-suckers oc-films">{films.map((item) => <li key={item.id}>
            <span className="oc-step green">film</span>
            <div className="oc-sucker-main"><strong>{item.tytul_roboczy}</strong><small>{statusLabel(item.status)} · {item.tydzien}</small></div>
            <span className="oc-sucker-actions"><button className="icon-button" onClick={() => onOpen(item.id)} title="Otwórz kartę odcinka"><FileText size={13}/></button></span>
          </li>)}</ul>}
          <button className="oc-add" onClick={() => setAdding(arm.id)}><Plus size={12}/>przyssawka</button>
        </section>;
        })}
    </div>
    <p className="module-help"><ShieldCheck size={14}/>Licznik ramienia: przyssawki · nagrane · opublikowane. Etap przyssawki zmieniasz kliknięciem (pomysł ↔ wybrany). Przyssawka to temat, a karta odcinka to temat w konkretnym formacie: „+” dodaje kolejną treść, kolorowe kafelki otwierają karty, przerywane podpowiadają formaty z odczuć.</p>

    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form className="form-modal" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const text = (name: string) => String(form.get(name) ?? "").trim();
                if (editing === "head")
                    setOctopus((current) => ({ ...current, czym_sie_zajmuje: text("czym_sie_zajmuje"), idealny_klient: text("idealny_klient"), co_chce_osiagnac: text("co_chce_osiagnac") }));
                else
                    setOctopus((current) => ({ ...current, macki: current.macki.map((item) => (item.id === editing ? { ...item, nazwa: text("nazwa"), problem: text("problem"), receptory: { odczucia: text("odczucia"), zalezy: text("zalezy"), obiekcje: text("obiekcje") }, produkty: text("produkty").split(",").map((value) => value.trim()).filter(Boolean) } : item)) }));
                setEditing(null);
            }}>
      <div className="form-modal-head"><h3>{editing === "head" ? "Głowa ośmiornicy" : "Ramię ośmiornicy"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      {editing === "head" ? <><label>Czym się zajmuję<textarea name="czym_sie_zajmuje" rows={2} autoFocus defaultValue={octopus.czym_sie_zajmuje}/></label><label>Kto jest idealnym klientem<textarea name="idealny_klient" rows={2} defaultValue={octopus.idealny_klient}/></label><label>Co chce osiągnąć<textarea name="co_chce_osiagnac" rows={2} defaultValue={octopus.co_chce_osiagnac}/></label></> : <>
        <label>Nazwa obszaru<input name="nazwa" autoFocus defaultValue={octopus.macki.find((item) => item.id === editing)?.nazwa}/></label>
        <label>Opis obszaru i problem odbiorcy<textarea name="problem" rows={2} defaultValue={octopus.macki.find((item) => item.id === editing)?.problem}/></label>
        <label>Odczucia<textarea name="odczucia" rows={2} defaultValue={octopus.macki.find((item) => item.id === editing)?.receptory?.odczucia}/></label>
        <label>Na czym zależy<input name="zalezy" defaultValue={octopus.macki.find((item) => item.id === editing)?.receptory?.zalezy}/></label>
        <label>Obiekcje<textarea name="obiekcje" rows={2} defaultValue={octopus.macki.find((item) => item.id === editing)?.receptory?.obiekcje}/></label>
        <label>Produkty (po przecinku)<input name="produkty" defaultValue={octopus.macki.find((item) => item.id === editing)?.produkty?.join(", ")}/></label></>}
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}

    {adding && <div className="modal-layer" onMouseDown={() => setAdding(null)}><form className="form-modal" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const text = (name: string) => String(form.get(name) ?? "").trim();
                if (!text("tytul"))
                    return;
                setTopics((current) => [...current, { id: `temat-${newId()}`, tytul: text("tytul"), mackaId: adding, problem: text("problem"), zrodlo: text("zrodlo"), format: text("format") as ContentFormat, priorytet: text("priorytet") as Topic["priorytet"], status: "pomysł" }]);
                setAdding(null);
            }}>
      <div className="form-modal-head"><h3>Nowa przyssawka — {label(adding)}</h3><button type="button" onClick={() => setAdding(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Temat<input name="tytul" required autoFocus/></label>
      <label>Problem odbiorcy<textarea name="problem" rows={2}/></label>
      <div className="form-row"><label>Format<select name="format" defaultValue="obserwacje">{contentFormats.map((format) => <option key={format}>{format}</option>)}</select></label>
        <label>Priorytet<select name="priorytet" defaultValue="średni"><option>wysoki</option><option>średni</option><option>niski</option></select></label></div>
      <label>Źródło<input name="zrodlo" list="oc-sources" placeholder="skąd wiesz, że to problem?"/><datalist id="oc-sources">{ocSources.map((source) => <option key={source} value={source}/>)}</datalist></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setAdding(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Dodaj</button></div>
    </form></div>}
  </>;
}
function FormatChips({ topic, cards, onOpen, onMake }: {
    topic: Topic;
    cards: Episode[];
    onOpen: (id: string) => void;
    onMake: (idea: FeelingTitle) => void;
}) {
    const ideas = topicFormatIdeas(topic).filter((idea) => !cards.some((card) => card.formatTresci === idea.format));
    const free = [...new Map(ideas.map((idea) => [idea.format, idea])).values()];
    if (!cards.length && !free.length)
        return null;
    return <span className="oc-formats">
    {cards.map((card) => <button key={card.id} className={`oc-card-chip is-done ${statusIndex(card.status) >= statusIndex("opublikowane") ? "is-live" : ""}`} onClick={() => onOpen(card.id)} title={`${card.tytul_roboczy} — ${statusLabel(card.status)}`}><FileText size={10}/>{card.formatTresci ?? "bez formatu"}<em>{statusLabel(card.status)}</em></button>)}
    {free.slice(0, cards.length ? 2 : 3).map((idea) => <button key={idea.format} className="oc-card-chip is-idea" onClick={() => onMake(idea)} title={`Zrób kartę: ${idea.tytul}`}>+ {idea.format}</button>)}
    {free.length > (cards.length ? 2 : 3) && <small className="oc-more">+{free.length - (cards.length ? 2 : 3)} formatów</small>}
  </span>;
}
function BoardView({ episodes, octopus, topics, onOpen, onSave }: {
    episodes: Episode[];
    octopus: Octopus;
    topics: Topic[];
    onOpen: (id: string) => void;
    onSave: (episode: Episode) => void;
}) {
    const [formatFilter, setFormatFilter] = useState<string>("wszystkie");
    const used = contentFormats.filter((format) => episodes.some((item) => item.formatTresci === format));
    const shown = formatFilter === "wszystkie" ? episodes : episodes.filter((item) => (item.formatTresci ?? "bez formatu") === formatFilter);
    const topicName = (id?: string) => topics.find((topic) => topic.id === id)?.tytul;
    const [members] = useTeamMembers();
    const [stageOwners, setStageOwner] = useStageOwners();
    return <>{used.length > 0 && <div className="pill-row oc-kind"><button className={formatFilter === "wszystkie" ? "selected" : ""} onClick={() => setFormatFilter("wszystkie")}>Wszystkie formaty</button>{used.map((format) => <button key={format} className={formatFilter === format ? "selected" : ""} onClick={() => setFormatFilter(format)}>{format} · {episodes.filter((item) => item.formatTresci === format).length}</button>)}{episodes.some((item) => !item.formatTresci) && <button className={formatFilter === "bez formatu" ? "selected" : ""} onClick={() => setFormatFilter("bez formatu")}>bez formatu</button>}</div>}
  <div className="studio-board">{statuses.map((status, index) => {
            const list = shown.filter((item) => item.status === status.id).sort((a, b) => a.tydzien.localeCompare(b.tydzien));
            return <section key={status.id} className="studio-column">
      <header><strong>{status.label}</strong><OwnerPick members={members} value={stageOwners[status.id]} onChange={(id) => setStageOwner(status.id, id)} title="Kto prowadzi ten etap — osoba z zakładki Zespół"/><small>{list.length}</small></header>
      <p className="studio-gate">Dalej, gdy: {status.gate}</p>
      {list.map((episode) => {
                    const missing = missingToLeave(episode);
                    return <article key={episode.id} className="studio-card">
        <button className="studio-card-title" onClick={() => onOpen(episode.id)}>{episode.tytul_roboczy}</button>
        <small>{episode.tydzien} · {tentacleLabel(octopus, episode.mackaId)}</small>
        <OwnerPick members={members} value={episode.odpowiedzialny ?? ""} onChange={(id) => onSave({ ...episode, odpowiedzialny: id || undefined })} empty={`etap: ${members.find((item) => item.id === stageOwners[episode.status])?.name ?? "—"}`} title="Odpowiedzialny za tę kartę"/>
        {(episode.formatTresci || topicName(episode.tematId)) && <span className="oc-formats">{episode.formatTresci && <span className="oc-card-chip is-done">{episode.formatTresci}</span>}{topicName(episode.tematId) && <small className="oc-more" title="Temat z ośmiornicy">↳ {topicName(episode.tematId)}</small>}</span>}
        {missing.length > 0 && <span className="studio-missing"><AlertTriangle size={11}/>brakuje: {missing.join(", ")}</span>}
        {episode.status === "do akceptacji montażu" && episode.uwagi_akceptacji && <span className="cell-note">uwagi: {episode.uwagi_akceptacji}</span>}
        <div className="studio-card-actions">
          <button className="icon-button" disabled={index === 0} onClick={() => onSave({ ...episode, status: statuses[index - 1].id })} aria-label="Wstecz"><ArrowLeft size={13}/></button>
          {episode.status === "do akceptacji montażu" && <button className="mini-link" onClick={() => { const note = window.prompt("Uwagi do montażu (karta wraca do montażu):", episode.uwagi_akceptacji); if (note !== null)
                        onSave({ ...episode, status: "montaż", uwagi_akceptacji: note }); }}>uwagi → montaż</button>}
          <button className="icon-button" disabled={index === statuses.length - 1 || missing.length > 0} title={missing.length ? `Najpierw: ${missing.join(", ")}` : `Dalej: ${statuses[Math.min(index + 1, statuses.length - 1)].label}`} onClick={() => onSave({ ...episode, status: statuses[index + 1].id })} aria-label="Dalej"><ArrowRight size={13}/></button>
        </div>
      </article>;
                })}
      {list.length === 0 && <p className="studio-empty">—</p>}
    </section>;
        })}</div></>;
}
function CardsView({ episodes, octopus, topics, selected, onSelect, onSave, onRemove, onImport }: {
    episodes: Episode[];
    octopus: Octopus;
    topics: Topic[];
    selected: string | null;
    onSelect: (id: string | null) => void;
    onSave: (episode: Episode) => void;
    onRemove: (episode: Episode) => void;
    onImport: (episode: Episode) => void;
}) {
    const episode = episodes.find((item) => item.id === selected) ?? null;
    const fileInput = useRef<HTMLInputElement>(null);
    const [importText, setImportText] = useState<string | null>(null);
    const [importError, setImportError] = useState("");
    const [revision, setRevision] = useState(0);
    const runImport = (source: string) => {
        try {
            const probe = markdownToEpisode(source, octopus.macki);
            const existing = episodes.find((item) => item.id === probe.id);
            if (existing && !window.confirm(`Karta ${probe.id} już jest. Nadpisać ją danymi z pliku?`))
                return;
            onImport(existing ? markdownToEpisode(source, octopus.macki, existing) : probe);
            setRevision((current) => current + 1);
            setImportText(null);
            setImportError("");
        }
        catch (error) {
            setImportError(error instanceof Error ? error.message : "Nie udało się odczytać pliku.");
        }
    };
    const [filters, setFilters] = useStoredState<CardFilters>("tresci:karty-filtry", emptyCardFilters, { scoped: false });
    const [layout, setLayout] = useStoredState<CardLayout>("tresci:karty-widok", "kafelki", { scoped: false });
    const sorted = filterCards(episodes, { ...emptyCardFilters, ...filters }, topics, octopus);
    const tools = <>
    <input ref={fileInput} type="file" accept=".md,text/markdown,text/plain" hidden onChange={async (event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file)
        runImport(await file.text()); }}/>
    {importText !== null && <div className="modal-layer" onMouseDown={() => setImportText(null)}><form className="form-modal wide-modal" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); runImport(importText); }}>
      <div className="form-modal-head"><h3>Wklej kartę (Markdown + YAML)</h3><button type="button" onClick={() => setImportText(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <textarea className="mono-area" rows={16} autoFocus value={importText} onChange={(event) => setImportText(event.target.value)} placeholder={"---\nid: 2026-w41-...\ntytul_roboczy: ...\n---\n\n## Hak\n..."}/>
      {importError && <p className="studio-missing"><AlertTriangle size={11}/>{importError}</p>}
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setImportText(null)}>Anuluj</button><button type="submit" className="primary-button"><Upload size={15}/>Wczytaj</button></div>
    </form></div>}
  </>;
    if (!episode)
        return <div className="studio-cards-all">
    <div className="eb-import"><button className="mini-link" onClick={() => fileInput.current?.click()}><Upload size={12}/>wczytaj plik .md</button><button className="mini-link" onClick={() => setImportText("")}>wklej kartę</button>{importError && <span className="studio-missing"><AlertTriangle size={11}/>{importError}</span>}</div>
    <EpisodeBrowser episodes={episodes} octopus={octopus} topics={topics} filters={{ ...emptyCardFilters, ...filters }} setFilters={setFilters} layout={layout} setLayout={setLayout} onOpen={(id) => onSelect(id)}/>
    {tools}
  </div>;
    return <div className="studio-cards">
    <aside className="studio-card-list workspace-card">
      <button className="secondary-button compact-button eb-all" onClick={() => onSelect(null)}><LayoutGrid size={13}/>Wszystkie karty</button>
      <CardFilterBar episodes={episodes} octopus={octopus} topics={topics} filters={{ ...emptyCardFilters, ...filters }} setFilters={setFilters} compact/>
      <div className="studio-list-head"><strong>Karty <small>{sorted.length}</small></strong><span className="row-actions"><button className="mini-link" onClick={() => fileInput.current?.click()}><Upload size={12}/>plik .md</button><button className="mini-link" onClick={() => setImportText("")}>wklej</button></span></div>
      {importError && <p className="studio-missing"><AlertTriangle size={11}/>{importError}</p>}
      {sorted.map((item) => <button key={item.id} className={`studio-list-item ${item.id === selected ? "selected" : ""}`} onClick={() => onSelect(item.id)}><strong>{item.tytul_roboczy}</strong><small>{item.tydzien} · {statusLabel(item.status)}{item.formatTresci ? ` · ${item.formatTresci}` : ""}</small></button>)}
      {sorted.length === 0 && <p className="tiny-note">{episodes.length ? "Żadna karta nie pasuje do filtrów." : "Brak kart. Utwórz pierwszą przyciskiem „Nowa karta” albo z tematu w Ośmiornicy."}</p>}
    </aside>
    {episode ? <CardEditor key={`${episode.id}-${revision}`} episode={episode} octopus={octopus} topics={topics} episodes={episodes} onOpen={onSelect} onSave={onSave} onRemove={onRemove}/> : <div className="workspace-card"><Empty title="Wybierz kartę z listy">Karta odcinka mówi Dawidowi, co nagrać, a Codexowi — jak zmontować.</Empty></div>}
    {tools}
  </div>;
}
function Section({ title, hint, help, open, children }: {
    title: string;
    hint?: string;
    help?: string;
    open?: boolean;
    children: ReactNode;
}) {
    return <details className="studio-section studio-toggle" open={open}><summary><span>{title}{hint && <small>{hint}</small>}</span><ChevronDown size={16}/></summary>
    {help && <p className="studio-help">{help}</p>}{children}</details>;
}
const youTubeId = (url: string) => url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/)?.[1] ?? "";
function VideoPreview({ url }: {
    url: string;
}) {
    if (!url.trim())
        return null;
    const id = youTubeId(url);
    return id ? <div className="studio-video"><iframe src={`https://www.youtube-nocookie.com/embed/${id}`} title="Podgląd filmu" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen/></div>
        : <a className="mini-link strong" href={url} target="_blank" rel="noreferrer">Otwórz plik filmu ↗</a>;
}
function PillSelect({ label, color, children }: {
    label: string;
    color: string;
    children: ReactNode;
}) {
    return <label className="studio-pill" style={{ ["--c" as string]: color }}><span>{label}</span>{children}</label>;
}
function AutoTextarea({ value, onChange, minRows = 2, placeholder, autoFocus, onBlur }: {
    value: string;
    onChange: (value: string) => void;
    minRows?: number;
    placeholder?: string;
    autoFocus?: boolean;
    onBlur?: () => void;
}) {
    const ref = useRef<HTMLTextAreaElement>(null);
    useEffect(() => { const el = ref.current; if (!el)
        return; el.style.height = "auto"; el.style.height = `${el.scrollHeight + 24}px`; }, [value]);
    return <textarea ref={ref} className="auto-textarea" rows={minRows} value={value} placeholder={placeholder} autoFocus={autoFocus} onBlur={onBlur} onChange={(event) => onChange(event.target.value)}/>;
}
function SpokenText({ text }: {
    text: string;
}) {
    const parts = text.split(/\s+•\s+/).map((part) => part.trim()).filter(Boolean);
    return <ul className="spoken-parts">{parts.map((part, i) => {
            const match = part.match(/^([A-ZĄĆĘŁŃÓŚŹŻ0-9][A-ZĄĆĘŁŃÓŚŹŻ0-9 .]{1,30}):\s*(.*)$/s);
            return <li key={i} className={match ? `is-${match[1].split(" ")[0].toLowerCase()}` : ""}>{match ? <><b>{match[1]}</b><span>{match[2]}</span></> : <span>{part}</span>}</li>;
        })}</ul>;
}
function SceneCard({ index, scene, onChange, onToggle, onRemove }: {
    index: number;
    scene: Episode["sceny"][number];
    onChange: (scene: Episode["sceny"][number]) => void;
    onToggle: () => void;
    onRemove: () => void;
}) {
    const [editing, setEditing] = useState(!scene.slychac.trim());
    return <div className={`scene-card ${scene.zrobione ? "is-done" : ""}`}>
    <div className="scene-card-head"><b className="scene-num">{index + 1}</b><button type="button" className="scene-check" onClick={onToggle} aria-pressed={!!scene.zrobione} title={scene.zrobione ? "Odznacz punkt" : "Odhacz punkt jako zrobiony"}>{scene.zrobione && <Check size={16}/>}</button>
      <label className="scene-screen"><small>Co widać</small><AutoTextarea minRows={2} value={scene.ekran} onChange={(ekran) => onChange({ ...scene, ekran })} placeholder="Np. Ty do kamery, ekran panelu, animacja A05"/></label>
      <label className="scene-time" title="Ile minut nagrania na ten punkt">~<input type="number" min={0} value={scene.minuty} onChange={(event) => onChange({ ...scene, minuty: Number(event.target.value) || 0 })}/>min</label>
      <button className="icon-button" onClick={() => setEditing(!editing)} aria-label={editing ? "Pokaż czytelnie" : "Edytuj tekst"} title={editing ? "Gotowe" : "Edytuj tekst"}>{editing ? <Check size={14}/> : <Pencil size={14}/>}</button>
      <button className="icon-button" onClick={onRemove} aria-label="Usuń punkt"><Trash2 size={13}/></button></div>
    <div className="scene-card-body"><small>Co mówisz</small>
      {editing ? <AutoTextarea minRows={8} autoFocus={!!scene.slychac} value={scene.slychac} onChange={(slychac) => onChange({ ...scene, slychac })} onBlur={() => scene.slychac.trim() && setEditing(false)} placeholder="Co mówisz w tym punkcie. Części oddzielaj „ • ”, np. MÓWISZ: … • PRZYKŁAD: …"/>
            : <div className="scene-read" role="button" tabIndex={0} onClick={() => setEditing(true)} onKeyDown={(event) => event.key === "Enter" && setEditing(true)}><SpokenText text={scene.slychac}/></div>}</div>
  </div>;
}
function Field({ label, children, wide }: {
    label: ReactNode;
    children: ReactNode;
    wide?: boolean;
}) {
    return <label className={`studio-field ${wide ? "wide" : ""}`}><span>{label}</span>{children}</label>;
}
function CardEditor({ episode, octopus, topics, episodes, onOpen, onSave, onRemove }: {
    episode: Episode;
    octopus: Octopus;
    topics: Topic[];
    episodes: Episode[];
    onOpen: (id: string) => void;
    onSave: (episode: Episode) => void;
    onRemove: (episode: Episode) => void;
}) {
    const [draft, setDraft] = useState(episode);
    const [preview, setPreview] = useState<{
        title: string;
        file: string;
        text: string;
    } | null>(null);
    const [copied, setCopied] = useState(false);
    const dirty = JSON.stringify(draft) !== JSON.stringify(episode);
    const set = <K extends keyof Episode>(key: K, value: Episode[K]) => setDraft((current) => ({ ...current, [key]: value }));
    const missing = missingToLeave(draft);
    const index = statusIndex(draft.status);
    const tentacle = tentacleLabel(octopus, draft.mackaId);
    const [members] = useTeamMembers();
    const [stageOwners] = useStageOwners();
    const yt = useYouTubeData();
    const armIndex = octopus.macki.findIndex((item) => item.id === draft.mackaId);
    const armColor = armIndex < 0 ? "#8b93a7" : `hsl(${(armIndex * 360) / Math.max(1, octopus.macki.length)} 70% 66%)`;
    const now = isoWeek();
    const weeks = [...new Set([...Array.from({ length: 26 }, (_, i) => addWeeks(now, i - 8)), draft.tydzien].filter(Boolean))].sort();
    const siblings = draft.tematId ? episodes.filter((item) => item.id !== draft.id && item.tematId === draft.tematId) : [];
    const move = (target: Status) => { const next = { ...draft, status: target }; setDraft(next); onSave(next); };
    const updateList = <T,>(key: "sceny" | "materialy" | "rolka", list: T[]) => set(key, list as Episode[typeof key]);
    const toggleScene = (position: number) => { const next = { ...draft, sceny: draft.sceny.map((item, i) => (i === position ? { ...item, zrobione: !item.zrobione } : item)) }; setDraft(next); onSave(next); };
    const fillFromYouTube = (w7: YtWindow, w28: YtWindow) => setDraft((current) => {
        const merge = (row: Metrics, value: YtWindow): Metrics => (value ? { ...row, wyswietlenia: value.views, sredni_czas: formatClock(value.averageViewDuration) } : row);
        return { ...current, wyniki: { d7: merge(current.wyniki.d7, w7), d28: merge(current.wyniki.d28, w28) } };
    });
    const metrics = (period: "d7" | "d28", key: keyof Metrics, value: string) => setDraft((current) => ({ ...current, wyniki: { ...current.wyniki, [period]: { ...current.wyniki[period], [key]: key === "sredni_czas" ? value : value === "" ? null : Number(value.replace(",", ".")) } } }));
    return <div className="studio-editor workspace-card">
    <div className="studio-editor-head">
      <div><small>{draft.id}</small><h3>{draft.tytul_roboczy || "Bez tytułu"}</h3><span className="studio-head-tags"><span className="owner-tag owner-none">{statuses[index].label}</span><span className="tiny-note">odpowiedzialny:</span><OwnerPick members={members} value={draft.odpowiedzialny ?? ""} onChange={(id) => set("odpowiedzialny", id || undefined)} empty={`${members.find((item) => item.id === stageOwners[draft.status])?.name ?? "—"} (z etapu)`}/></span></div>
      <div className="row-actions">
        <button className="secondary-button compact-button" onClick={() => setPreview({ title: "Paczka do montażu", file: `${draft.id}-montaz.md`, text: codexPackage(draft) })}><Package size={14}/>Paczka do montażu</button>
        <button className="secondary-button compact-button" onClick={() => setPreview({ title: "Plik karty", file: `${draft.id}.md`, text: episodeToMarkdown(draft, tentacle) })}><Download size={14}/>Plik karty</button>
        <button className="icon-button" onClick={() => onRemove(episode)} aria-label="Usuń kartę"><Trash2 size={14}/></button>
      </div>
    </div>
    <div className="studio-status-bar">
      <button className="secondary-button compact-button" disabled={index === 0} onClick={() => move(statuses[index - 1].id)}><ArrowLeft size={13}/>{index > 0 ? statuses[index - 1].label : "—"}</button>
      <span>{missing.length ? <><AlertTriangle size={12}/>Żeby przejść dalej, brakuje: {missing.join(", ")}</> : index < statuses.length - 1 ? <><Check size={12}/>Można przejść dalej</> : "Ostatni etap"}</span>
      <button className="primary-button compact-button" disabled={index === statuses.length - 1 || missing.length > 0} onClick={() => move(statuses[index + 1].id)}>{index < statuses.length - 1 ? statuses[index + 1].label : "—"}<ArrowRight size={13}/></button>
    </div>

    <Section title="Ogólne" open help="O czym jest film i dla kogo. Wypełniasz raz, na początku.">
      <div className="studio-fields">
        <Field label="Tytuł roboczy"><input value={draft.tytul_roboczy} onChange={(event) => set("tytul_roboczy", event.target.value)}/></Field>
        <Field label={<>Tytuł YouTube <em className={draft.tytul_yt.length > 70 ? "negative" : ""}>{draft.tytul_yt.length}/70</em></>}><input value={draft.tytul_yt} onChange={(event) => set("tytul_yt", event.target.value)}/></Field>
        <div className="studio-cats">
          <PillSelect label="Obszar" color={armColor}><select value={draft.mackaId} onChange={(event) => set("mackaId", event.target.value)}><option value="">— bez obszaru —</option>{octopus.macki.map((item, position) => <option key={item.id} value={item.id}>{item.nazwa || `Ramię ${position + 1}`}</option>)}</select></PillSelect>
          <PillSelect label="Przyssawka" color={armColor}><select value={draft.tematId ?? ""} onChange={(event) => { const topic = topics.find((item) => item.id === event.target.value); setDraft((current) => ({ ...current, tematId: topic?.id, temat: topic ? topic.tytul : current.temat, mackaId: topic ? topic.mackaId : current.mackaId })); }}><option value="">— bez tematu —</option>{octopus.macki.map((item, index) => { const list = topics.filter((entry) => entry.mackaId === item.id); return list.length ? <optgroup key={item.id} label={item.nazwa || `Ramię ${index + 1}`}>{list.map((entry) => <option key={entry.id} value={entry.id}>{entry.tytul}</option>)}</optgroup> : null; })}</select></PillSelect>
          <PillSelect label="Format" color={draft.formatTresci ? formatColor(draft.formatTresci) : "#8b93a7"}><select value={draft.formatTresci ?? ""} onChange={(event) => set("formatTresci", (event.target.value || undefined) as ContentFormat | undefined)}><option value="">— bez formatu —</option>{contentFormats.map((format) => <option key={format} value={format}>{format}</option>)}</select></PillSelect>
          <PillSelect label="Tydzień" color={draft.tydzien === now ? "#4ade80" : draft.tydzien < now ? "#8b93a7" : "#60a5fa"}><select value={draft.tydzien} onChange={(event) => set("tydzien", event.target.value)}>{weeks.map((week) => <option key={week} value={week}>{week}{week === now ? " (ten tydzień)" : ""}</option>)}</select></PillSelect>
        </div>
        {!draft.tematId && <Field label="Temat"><input value={draft.temat} onChange={(event) => set("temat", event.target.value)}/></Field>}
        {siblings.length > 0 && <Field label="Inne treści z tego tematu" wide><span className="oc-formats">{siblings.map((item) => <button type="button" key={item.id} className="oc-card-chip is-done" onClick={() => onOpen(item.id)} title={item.tytul_roboczy}><FileText size={10}/>{item.formatTresci ?? "bez formatu"}<em>{statusLabel(item.status)}</em></button>)}</span></Field>}
        <Field label="Problem widza — jednym zdaniem, jego słowami" wide><input value={draft.problem_odbiorcy} onChange={(event) => set("problem_odbiorcy", event.target.value)}/></Field>
        <Field label="Obietnica — co widz umie po obejrzeniu" wide><input value={draft.obietnica} onChange={(event) => set("obietnica", event.target.value)}/></Field>
      </div>
    </Section>

    <Section title="Scenariusz" hint="pisze Claude, Ty akceptujesz" help="Trzy części: jak zaczynasz, o czym mówisz po kolei i jak kończysz. Każdy punkt to jedna część filmu.">
      <div className="studio-fields"><Field label="1. Początek — pierwsze zdania, które zatrzymają widza" wide><AutoTextarea minRows={4} value={draft.hak} onChange={(value) => set("hak", value)} placeholder="Np. „Miałem pięć aplikacji i wszystko w głowie. Pokażę Ci, co zrobiłem zamiast tego.”"/></Field></div>
      <div className="scene-list"><small className="tiny-note">2. Punkty filmu po kolei — co mówisz i co wtedy widać. Kwadracik obok numeru odhacza punkt, ołówek zmienia tekst. Zrobione: {draft.sceny.filter((item) => item.zrobione).length}/{draft.sceny.length}</small>{draft.sceny.map((scene, position) => <SceneCard key={position} index={position} scene={scene} onChange={(next) => updateList("sceny", draft.sceny.map((item, i) => (i === position ? next : item)))} onToggle={() => toggleScene(position)} onRemove={() => updateList("sceny", draft.sceny.filter((_, i) => i !== position))}/>)}
        <button className="mini-add" onClick={() => updateList("sceny", [...draft.sceny, { ekran: "", slychac: "", minuty: 5 }])}><Plus size={12}/>punkt</button></div>
      {!!draft.animacje?.length && <details className="studio-animations"><summary>Animacje AI pod tekst ({draft.animacje.length}) — dla montażu</summary>
        {draft.animacjeStyl && <p className="tiny-note">Styl doklejany do każdego promptu: <code>{draft.animacjeStyl}</code></p>}
        <div className="studio-animations-table"><table><thead><tr><th>#</th>{draft.animacje.some((item) => item.punkt) && <th>Punkt</th>}<th>Pod słowa</th><th>Czas</th><th>Prompt dla AI</th><th>Napis na montażu</th></tr></thead>
          <tbody>{draft.animacje.map((item) => <tr key={item.nr}><td><b>{item.nr}</b></td>{draft.animacje?.some((entry) => entry.punkt) && <td>{item.punkt}</td>}<td>{item.pod}</td><td>{item.czas}</td><td>{item.prompt}</td><td>{item.napis}</td></tr>)}</tbody></table></div>
        <p className="tiny-note">Napisy i liczby dokłada montaż, nie generator. Pliki: A01.mp4 … A{String(draft.animacje.length).padStart(2, "0")}.mp4.</p></details>}
      <div className="studio-fields"><Field label="3. Zakończenie — co widz ma zrobić po filmie" wide><input value={draft.wezwanie} onChange={(event) => set("wezwanie", event.target.value)} placeholder="Np. „Wejdź na dawidszolc.pl i pobierz…”"/></Field></div>
    </Section>

    <Section title="Publikacja" hint="Dawid" help="Wszystko, co wklejasz do YouTube przy wrzucaniu filmu. Po publikacji wklej link — wyniki pobiorą się same.">
      <div className="studio-fields">
        <Field label="Data publikacji"><input type="date" value={draft.data_publikacji} onChange={(event) => { const date = event.target.value; setDraft((current) => ({ ...current, data_publikacji: date, tydzien: date ? weekOfDate(date) : current.tydzien })); }}/></Field>
        <Field label="Tagi"><input value={draft.tagi} onChange={(event) => set("tagi", event.target.value)} placeholder="po przecinku"/></Field>
        <Field label="Opis YouTube" wide><textarea rows={4} value={draft.opis_yt} onChange={(event) => set("opis_yt", event.target.value)}/></Field>
        <Field label="Rozdziały — „00:00 Nazwa”, jeden w linii" wide><textarea rows={4} value={draft.rozdzialy_yt} onChange={(event) => set("rozdzialy_yt", event.target.value)}/></Field>
        {(yt.data?.videos.length ?? 0) > 0 && <Field label="Film z zakładki YouTube (wybierz, a link wpisze się sam)" wide><select value={youtubeVideoId(draft.link_yt) ?? ""} onChange={(event) => set("link_yt", event.target.value ? `https://youtu.be/${event.target.value}` : "")}><option value="">— wybierz film z kanału —</option>{yt.data!.videos.map((video) => <option key={video.id} value={video.id}>{video.title} · {new Date(video.publishedAt).toLocaleDateString("pl-PL")} · {formatNumber(video.views)} wyśw.</option>)}</select></Field>}
        <Field label="Link YouTube po publikacji" wide><input value={draft.link_yt} onChange={(event) => set("link_yt", event.target.value)}/></Field>
        <Field label="Link UTM (dawidszolc.pl) — do opisu filmu" wide><input value={draft.link_utm} onChange={(event) => set("link_utm", event.target.value)}/></Field>
      </div>
      <VideoPreview url={draft.link_yt}/>
    </Section>

    <Section title="Wyniki" hint="po 7 i 28 dniach" help="Wyświetlenia i czas oglądania biorą się z zakładki YouTube (wystarczy wybrać film w Publikacji). CTR i wejścia na stronę wpisujesz sam, a na końcu jedno zdanie: co poprawić.">
      <EpisodeYouTubeResults link={draft.link_yt} onFill={fillFromYouTube}/>
      <div className="workspace-table-wrap"><table className="workspace-table studio-metrics"><thead><tr><th>Po</th><th>Wyświetlenia</th><th>CTR miniatury %</th><th>Śr. czas oglądania</th><th>Odwiedziny z filmu (UTM)</th><th>Wyświetlenia rolki</th></tr></thead>
        <tbody>{(["d7", "d28"] as const).map((period) => <tr key={period}><td>{period === "d7" ? "7 dniach" : "28 dniach"}</td>{(["wyswietlenia", "ctr", "sredni_czas", "klikniecia", "wyswietlenia_rolki"] as const).map((key) => <td key={key}><input className="metric-input" value={draft.wyniki[period][key] ?? ""} onChange={(event) => metrics(period, key, event.target.value)} placeholder={key === "sredni_czas" ? "4:12" : "—"}/></td>)}</tr>)}</tbody></table></div>
      <Field label="Wniosek — co poprawić w następnym filmie" wide><textarea rows={2} value={draft.wniosek ?? ""} onChange={(event) => set("wniosek", event.target.value)}/></Field>
    </Section>

    <div className={`studio-save ${dirty ? "is-dirty" : ""}`}><span>{dirty ? "Masz niezapisane zmiany" : "Wszystko zapisane"}</span><button className="secondary-button compact-button" disabled={!dirty} onClick={() => setDraft(episode)}>Cofnij zmiany</button><button className="primary-button compact-button" disabled={!dirty} onClick={() => onSave({ ...draft, lista_ujec: draft.lista_ujec.map((line) => line.trim()).filter(Boolean) })}><Check size={14}/>Zapisz kartę</button></div>

    {preview && <div className="modal-layer" onMouseDown={() => setPreview(null)}><div className="form-modal wide-modal" onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{preview.title} — {preview.file}</h3><button type="button" onClick={() => setPreview(null)} aria-label="Zamknij"><X size={18}/></button></div>
      {dirty && <p className="studio-missing"><AlertTriangle size={11}/>Podgląd zawiera niezapisane zmiany z formularza.</p>}
      <pre className="mono-area">{preview.text}</pre>
      <div className="form-actions"><button className="secondary-button" onClick={async () => { await navigator.clipboard?.writeText(preview.text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}><ClipboardCopy size={14}/>{copied ? "Skopiowano" : "Kopiuj"}</button><button className="primary-button" onClick={() => downloadText(preview.file, preview.text)}><Download size={14}/>Pobierz .md</button></div>
    </div></div>}
  </div>;
}
function CalendarView({ episodes, firstPublicationWeek, onFirstPublicationWeek, onOpen, onPlan, onMove }: {
    episodes: Episode[];
    firstPublicationWeek: string;
    onFirstPublicationWeek: (week: string) => void;
    onOpen: (id: string) => void;
    onPlan: (week: string) => void;
    onMove: (id: string, week: string) => void;
}) {
    const current = isoWeek();
    const [over, setOver] = useState("");
    const valid = /^\d{4}-W\d{2}$/.test(firstPublicationWeek);
    const start = valid && firstPublicationWeek > addWeeks(current, -2) ? firstPublicationWeek : addWeeks(current, -2);
    const weeks = Array.from({ length: 13 }, (_, index) => addWeeks(start, index));
    const ready = statusIndex("do nagrania");
    const past = weeks.filter((week) => week < current);
    const upcoming = weeks.filter((week) => week >= current);
    const renderWeek = (week: string) => {
        const list = episodes.filter((item) => item.tydzien === week);
        const offset = Math.round((weekMonday(week).getTime() - weekMonday(current).getTime()) / 604800000);
        const warn = week >= firstPublicationWeek && offset >= 0 && offset <= 2 && !list.some((item) => statusIndex(item.status) >= ready);
        return <div key={week} className={`studio-week ${week === current ? "is-current" : ""} ${warn ? "is-warning" : ""} ${over === week ? "is-drop" : ""}`} onDragOver={(event) => { event.preventDefault(); setOver(week); }} onDragLeave={() => setOver((now) => (now === week ? "" : now))} onDrop={(event) => { event.preventDefault(); setOver(""); const id = event.dataTransfer.getData("text/plain"); if (id)
            onMove(id, week); }}>
      <div className="studio-week-label"><strong>{week}</strong><small>{weekRange(week)}{week === current ? " · ten tydzień" : ""}</small></div>
      <div className="studio-week-slot">{list.map((item) => <button key={item.id} className="studio-week-item" draggable title="Przeciągnij do innego tygodnia" onDragStart={(event) => { event.dataTransfer.setData("text/plain", item.id); event.dataTransfer.effectAllowed = "move"; }} onClick={() => onOpen(item.id)}><strong>{item.tytul_roboczy}</strong><small>{statusLabel(item.status)}{item.data_publikacji ? ` · publikacja ${item.data_publikacji}` : ""}</small></button>)}
        {list.length > 1 && <span className="studio-missing"><AlertTriangle size={11}/>{list.length} filmy w jednym slocie</span>}
        {warn && <span className="studio-missing"><AlertTriangle size={11}/>{list.length ? "karta nie jest jeszcze w „do nagrania”" : "brak karty"} — do publikacji zostało {offset === 0 ? "kilka dni" : offset === 1 ? "tydzień" : "dwa tygodnie"}</span>}
        {list.length === 0 && <button className="mini-add" onClick={() => onPlan(week)}><Plus size={12}/>zaplanuj film</button>}</div>
    </div>;
    };
    return <div className="workspace-card studio-calendar"><div className="calendar-settings"><label>Pierwszy tydzień publikacji<input value={firstPublicationWeek} onChange={(event) => onFirstPublicationWeek(event.target.value)} placeholder="2026-W42" pattern="\d{4}-W\d{2}"/></label><small>Kalendarz zaczyna się od tego tygodnia. Film przeciągasz myszką do innego tygodnia — data publikacji przesunie się razem z nim.</small></div>{past.length > 0 && <details className="past-weeks"><summary>Minione tygodnie <span>{past.length}</span></summary>{past.map(renderWeek)}</details>}{upcoming.map(renderWeek)}</div>;
}
function ResultsView({ episodes, octopus, websiteVisits, onWebsiteVisits, onOpen }: {
    episodes: Episode[];
    octopus: Octopus;
    websiteVisits: WebsiteVisits;
    onWebsiteVisits: (visits: WebsiteVisits | ((current: WebsiteVisits) => WebsiteVisits)) => void;
    onOpen: (id: string) => void;
}) {
    const published = episodes.filter((item) => statusIndex(item.status) >= statusIndex("opublikowane"));
    const best = (item: Episode) => (item.wyniki.d28.wyswietlenia !== null ? item.wyniki.d28 : item.wyniki.d7);
    const byTentacle = useMemo(() => octopus.macki.map((tentacle, index) => {
        const list = published.filter((item) => item.mackaId === tentacle.id);
        const views = list.reduce((sum, item) => sum + (best(item).wyswietlenia ?? 0), 0);
        const ctrs = list.map((item) => best(item).ctr).filter((value): value is number => value !== null);
        return { name: tentacle.nazwa || `Ramię ${index + 1}`, count: list.length, views, ctr: ctrs.length ? ctrs.reduce((a, b) => a + b, 0) / ctrs.length : null, clicks: list.reduce((sum, item) => sum + (best(item).klikniecia ?? 0), 0) };
    }), [octopus, published]);
    const maxViews = Math.max(1, ...byTentacle.map((item) => item.views));
    const cell = (value: number | null | string) => (value === null || value === "" ? "—" : typeof value === "number" ? value.toLocaleString("pl-PL") : value);
    const previous = websiteVisits.poprzedni_tydzien;
    const current = websiteVisits.obecny_tydzien;
    const yt = useYouTubeData();
    const cardOf = (videoId: string) => episodes.find((item) => youtubeVideoId(item.link_yt) === videoId);
    const change = previous !== null && current !== null && previous > 0 ? ((current - previous) / previous) * 100 : null;
    return <>
    <section className="website-visits-card workspace-card"><div><span>Odwiedziny dawidszolc.pl</span><strong>{cell(current)}</strong><small>tydzień do tygodnia {change === null ? "—" : `${change >= 0 ? "+" : ""}${change.toFixed(1).replace(".", ",")}%`}</small></div><label>Poprzedni tydzień<input type="number" min="0" value={previous ?? ""} onChange={(event) => onWebsiteVisits((value) => ({ ...value, poprzedni_tydzien: event.target.value === "" ? null : Number(event.target.value) }))} placeholder="wpisz ręcznie"/></label><label>Obecny tydzień<input type="number" min="0" value={current ?? ""} onChange={(event) => onWebsiteVisits((value) => ({ ...value, obecny_tydzien: event.target.value === "" ? null : Number(event.target.value) }))} placeholder="wpisz ręcznie"/></label></section>
    <section className="workspace-card"><div className="workspace-toolbar"><h3>Filmy z kanału YouTube</h3><span className="tiny-note">Prosto z zakładki YouTube Studio{yt.data?.syncedAt ? ` · synchronizacja ${new Date(yt.data.syncedAt).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}</span></div>
      {yt.data?.videos.length ? <div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Film</th><th>Opublikowany</th><th>Wyśw. teraz</th><th>Wyśw. 7 / 28 dni</th><th>Śr. czas 28</th><th>Polubienia</th><th>Karta odcinka</th></tr></thead>
        <tbody>{yt.data.videos.map((video) => { const card = cardOf(video.id); return <tr key={video.id}><td><strong>{video.title}</strong><small className="cell-note">{video.privacy}</small></td><td>{new Date(video.publishedAt).toLocaleDateString("pl-PL")}</td><td>{formatNumber(video.views)}</td><td>{video.w7 ? formatNumber(video.w7.views) : "—"} / {video.w28 ? formatNumber(video.w28.views) : "—"}</td><td>{video.w28 ? formatClock(video.w28.averageViewDuration) : "—"}</td><td>{formatNumber(video.likes)}</td><td>{card ? <button className="mini-link strong" onClick={() => onOpen(card.id)}>{card.tytul_roboczy}</button> : <small className="cell-note">bez karty — wybierz ten film w karcie (Publikacja)</small>}</td></tr>; })}</tbody></table></div>
            : <p className="tiny-note">{yt.error ? `Brak danych z YouTube: ${yt.error}` : yt.data ? "Na kanale nie ma jeszcze filmów." : "Wczytuję filmy z kanału…"}</p>}</section>
    <section className="workspace-card"><div className="workspace-toolbar"><h3>Odcinki opublikowane</h3><span className="tiny-note">Wyniki wpisujesz w karcie odcinka (sekcja „Wyniki”)</span></div>
      <div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Odcinek</th><th>Ramię</th><th>Wyśw. 7 / 28 dni</th><th>CTR 7 / 28</th><th>Śr. czas 28</th><th>Odwiedziny z filmu (UTM)</th><th>Rolka</th></tr></thead>
        <tbody>{published.map((item) => <tr key={item.id}><td><button className="mini-link strong" onClick={() => onOpen(item.id)}>{item.tytul_roboczy}</button><small className="cell-note">{item.tydzien}</small></td><td>{tentacleLabel(octopus, item.mackaId)}</td><td>{cell(item.wyniki.d7.wyswietlenia)} / {cell(item.wyniki.d28.wyswietlenia)}</td><td>{cell(item.wyniki.d7.ctr)} / {cell(item.wyniki.d28.ctr)}</td><td>{cell(item.wyniki.d28.sredni_czas)}</td><td>{cell(best(item).klikniecia)}</td><td>{cell(best(item).wyswietlenia_rolki)}</td></tr>)}</tbody></table>
        {published.length === 0 && <Empty title="Brak opublikowanych odcinków">Tu pojawią się filmy w statusie „opublikowane” i „wyniki”.</Empty>}</div></section>
    <section className="workspace-card"><div className="workspace-toolbar"><h3>Według ramion — które przyciąga</h3></div>
      <div className="studio-tentacle-bars">{byTentacle.map((item) => <div key={item.name}><span>{item.name}</span><div className="bar"><i style={{ width: `${(item.views / maxViews) * 100}%` }}/></div><small>{item.count} odc. · {item.views.toLocaleString("pl-PL")} wyśw. · CTR {item.ctr === null ? "—" : `${item.ctr.toFixed(1)}%`} · {item.clicks} klik.</small></div>)}</div></section>
  </>;
}
