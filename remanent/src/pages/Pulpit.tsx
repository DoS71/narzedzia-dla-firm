import { dataKrotka, dniDo, dzienTerminu, n } from "../api";
import { kolorGrupy, zmienne } from "../kolory";
import type { Dane } from "../types";
import { Pusto } from "../ui";
import type { Ctx } from "../ui";

type Poziom = "pilne" | "uwaga" | "info" | "ok";
interface Powiadomienie { grupa: string; poziom: Poziom; tekst: string; link?: string; akcja?: string }

const KOLEJNOSC: Poziom[] = ["pilne", "uwaga", "info", "ok"];
/** Polska odmiana: 1 produkt, 2 produkty, 5 produktów. */
const odm = (ile: number, jeden: string, kilka: string, wiele: string) => {
  const r10 = ile % 10, r100 = ile % 100;
  return `${ile} ${ile === 1 ? jeden : r10 >= 2 && r10 <= 4 && (r100 < 12 || r100 > 14) ? kilka : wiele}`;
};
const dni = (t: string) => (Date.now() - new Date(t.replace(" ", "T")).getTime()) / 86_400_000;

/** Powiadomienia liczone z danych — każdy widzi tylko te ze swoich zakładek (admin wszystkie). */
function powiadomienia(d: Dane): Powiadomienie[] {
  const ma = (f: string) => d.user.rola === "admin" || d.user.dostepy.includes(f);
  const p: Powiadomienie[] = [];
  const z = d.zamowienia;

  if (ma("zamow")) {
    const czerwone = d.produkty.filter((x) => x.status === "zamowic");
    const pomaranczowe = d.produkty.filter((x) => x.status === "pomyslec");
    const wgDostawcy = [...new Set(czerwone.map((x) => x.dostawca))].map((dost) => `${dost}: ${czerwone.filter((x) => x.dostawca === dost).length}`).join(", ");
    if (czerwone.length) p.push({ grupa: "Zakupy", poziom: "pilne", tekst: `${odm(czerwone.length, "produkt", "produkty", "produktów")} do zamówienia już (${wgDostawcy}).`, link: "#/zamow", akcja: "Zamów" });
    if (pomaranczowe.length) p.push({ grupa: "Zakupy", poziom: "uwaga", tekst: `${odm(pomaranczowe.length, "produkt", "produkty", "produktów")} do przemyślenia (pomarańczowe).`, link: "#/zamow" });
    if (!czerwone.length && !pomaranczowe.length) p.push({ grupa: "Zakupy", poziom: "ok", tekst: "Niczego nie brakuje — nic do zamówienia." });
    const wTrakcie = z.filter((y) => y.status === "w_trakcie");
    if (wTrakcie.length) p.push({ grupa: "Zakupy", poziom: "uwaga", tekst: `${odm(wTrakcie.length, "zamówienie czeka", "zamówienia czekają", "zamówień czeka")} na wysłanie maila do dostawcy (${wTrakcie.map((y) => y.dostawca).join(", ")}).`, link: "#/zamow", akcja: "Wyślij" });
  }
  if (ma("droga")) {
    for (const x of z.filter((y) => y.status === "braki")) {
      const brak = x.pozycje.filter((q) => q.przyjeto < q.zamowiono).map((q) => `${q.sku} −${n(q.zamowiono - q.przyjeto)}`).join(", ");
      p.push({ grupa: "Zakupy", poziom: "pilne", tekst: `Przyszło mniej: ${x.dostawca} ${x.id} (${brak}). Zdecyduj, czy reszta dojedzie.`, link: "#/droga", akcja: "Zdecyduj" });
    }
    const bezTerminu = z.filter((y) => (y.status === "w_drodze" || y.status === "czesciowo") && !y.termin);
    if (bezTerminu.length) p.push({ grupa: "Zakupy", poziom: "pilne", tekst: `${odm(bezTerminu.length, "zamówienie nie ma", "zamówienia nie mają", "zamówień nie ma")} terminu dostawy (${bezTerminu.map((y) => `${y.dostawca} ${y.id}`).join(", ")}).`, link: "#/droga", akcja: "Ustaw termin" });
    const poTerminie = z.filter((y) => (y.status === "w_drodze" || y.status === "czesciowo") && y.termin && dniDo(y.termin) < 0);
    for (const x of poTerminie) p.push({ grupa: "Zakupy", poziom: "uwaga", tekst: `${x.dostawca} ${x.id}: termin dostawy minął (${dzienTerminu(x.termin)}), a towaru nie ma. Dopytaj dostawcę.`, link: "#/droga" });
    const limit = d.ustawienia.dniDostawy + 3;
    const spoznione = z.filter((y) => (y.status === "w_drodze" || y.status === "czesciowo") && !y.termin && dni(y.utworzono) > limit);
    for (const x of spoznione) p.push({ grupa: "Zakupy", poziom: "uwaga", tekst: `${x.dostawca} ${x.id} jedzie już ${Math.floor(dni(x.utworzono))} dni (zamówione ${dataKrotka(x.utworzono)}). Warto dopytać dostawcę.`, link: "#/droga" });
  }
  if (ma("przyjete")) {
    const t = new Date();
    const dzis = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    const przyjecia = z.flatMap((x) => x.przyjecia.filter((q) => q.kiedy.startsWith(dzis)).map(() => x));
    if (przyjecia.length) p.push({ grupa: "Zakupy", poziom: "info", tekst: `Dziś magazyn przyjął ${odm(przyjecia.length, "dostawę", "dostawy", "dostaw")} (${[...new Set(przyjecia.map((x) => x.dostawca))].join(", ")}).`, link: "#/przyjete" });
  }
  if (ma("stany")) {
    const ujemne = d.produkty.filter((x) => x.stan < 0);
    if (ujemne.length) p.push({ grupa: "Zakupy", poziom: "uwaga", tekst: `${odm(ujemne.length, "produkt ma", "produkty mają", "produktów ma")} stan poniżej zera (${ujemne.slice(0, 5).map((x) => x.sku).join(", ")}${ujemne.length > 5 ? "…" : ""}) — trzeba je policzyć.`, link: "#/stany" });
  }
  if (ma("przyjecie")) {
    const czeka = z.filter((y) => ["w_drodze", "czesciowo", "braki"].includes(y.status)).sort((a, b) => a.utworzono.localeCompare(b.utworzono));
    const dzisiaj = czeka.filter((y) => y.termin && dniDo(y.termin) <= 0);
    if (dzisiaj.length) p.push({ grupa: "Hala 1", poziom: "uwaga", tekst: `Dziś (lub wcześniej) ma przyjechać: ${dzisiaj.map((y) => `${y.dostawca} ${y.id}`).join(", ")}.`, link: "#/przyjecie", akcja: "Przyjmij" });
    if (czeka.length) p.push({ grupa: "Hala 1", poziom: "info", tekst: `Czekamy na ${odm(czeka.length, "dostawę", "dostawy", "dostaw")}: ${czeka.slice(0, 4).map((x) => `${x.dostawca} ${x.id}`).join(", ")}${czeka.length > 4 ? "…" : ""}. Gdy przyjedzie — wpisz, ile przyszło.`, link: "#/przyjecie", akcja: "Przyjmij" });
    else p.push({ grupa: "Hala 1", poziom: "ok", tekst: "Nie czekamy na żadną dostawę." });
  }
  if (["produkcja-plan", "produkcja-zrobione", "produkcja-tektura"].some(ma)) p.push({ grupa: "Produkcja", poziom: "info", tekst: "Panel Produkcji jest w przygotowaniu — tu pojawią się braki do wyprodukowania." });
  if (["hala2-przyjecie", "hala2-palety", "hala2-stany"].some(ma)) p.push({ grupa: "Hala 2", poziom: "info", tekst: "Panel Hali 2 jest w przygotowaniu — tu pojawią się dostawy z produkcji i palety." });
  if (ma("produkty") && d.nieprzypisane?.length) {
    p.push({ grupa: "Admin", poziom: "uwaga", tekst: `${odm(d.nieprzypisane.length, "kod", "kody", "kodów")} z Sellasist bez przypisania — ich sprzedaż się nie liczy (${d.nieprzypisane.slice(0, 3).map((x) => x.kod || x.nazwa.slice(0, 30)).join(", ")}…).`, link: "#/produkty" });
  }
  if (ma("remanent")) {
    const zakupowi = d.ustawienia.dostawcy.map((x) => x.nazwa);
    const nie = d.produkty.filter((x) => x.status === "niepoliczone" && zakupowi.includes(x.dostawca));
    if (nie.length) {
      const wg = [...new Set(nie.map((x) => x.dostawca))].map((dost) => `${dost}: ${nie.filter((x) => x.dostawca === dost).length}`).join(", ");
      p.push({ grupa: "Admin", poziom: "uwaga", tekst: `${odm(nie.length, "kupowany produkt nie jest", "kupowane produkty nie są", "kupowanych produktów nie jest")} jeszcze policzony (${wg}). Do czasu remanentu nie ma ich na tablicy zamówień.`, link: "#/remanent", akcja: "Remanent" });
    }
  }
  if (d.user.rola === "admin") {
    const s = d.ustawienia;
    if (!s.saSync) p.push({ grupa: "Admin", poziom: "pilne", tekst: "Sellasist jeszcze nie przysłał zamówień — zaimportuj w n8n przepływ „Remanent — sprzedaż z Sellasist” i uruchom go.", link: "#/ustawienia" });
    else if (dni(s.saSync) > 1 / 24) p.push({ grupa: "Admin", poziom: "uwaga", tekst: `Zamówienia z Sellasist: ostatnio ${dataKrotka(s.saSync)} — ponad godzinę temu. Sprawdź, czy przepływ w n8n jest włączony.`, link: "#/ustawienia" });
    else p.push({ grupa: "Admin", poziom: "ok", tekst: `Sprzedaż z Sellasist liczy się na bieżąco (ostatnio ${dataKrotka(s.saSync)}, pobrane do ${dataKrotka(s.saPobranoDo)}).` });
  }
  return p;
}

/** Pulpit: powiadomienia dopasowane do dostępów osoby — admin widzi wszystkie panele. */
export default function Pulpit({ dane }: Ctx) {
  const lista = powiadomienia(dane);
  const grupy = [...new Set(lista.map((x) => x.grupa))];
  const pilne = lista.filter((x) => x.poziom === "pilne").length;
  const teraz = new Date();
  const godzina = teraz.getHours();
  const data = teraz.toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="stack">
      <section className="card hello">
        <div className="eyebrow">{data}</div>
        <h2>{godzina < 12 ? "Dzień dobry" : godzina < 18 ? "Cześć" : "Dobry wieczór"}, {dane.user.imie}<span className="iskra">.</span></h2>
        <p>{pilne ? `Masz ${odm(pilne, "pilną sprawę", "pilne sprawy", "pilnych spraw")} — są na górze.` : "Nic pilnego. Poniżej podsumowanie."}</p>
        <svg className="hello-heks" viewBox="0 0 200 200" aria-hidden="true">
          <polygon points="100,8 180,54 180,146 100,192 20,146 20,54" fill="none" stroke="var(--ramka-mocna)" strokeWidth="2" strokeDasharray="6 6" />
          <polygon points="112,40 166,71 166,133 112,164 58,133 58,71" fill="none" stroke="var(--kpk-orange)" strokeWidth="4" strokeLinejoin="round" />
          <polygon points="112,62 147,82 147,122 112,142 77,122 77,82" fill="var(--kpk-graphite)" />
        </svg>
      </section>
      {lista.length === 0 ? <Pusto>Nie masz jeszcze żadnych zakładek — poproś admina o dostęp.</Pusto> : (
        <div className="desk">
          {grupy.map((g) => (
            <section className="card desk-group" key={g} style={zmienne(kolorGrupy(g), "g")}>
              <header className="desk-head"><span className="acc-dot" /> <h2>{g}</h2></header>
              {lista.filter((x) => x.grupa === g).sort((a, b) => KOLEJNOSC.indexOf(a.poziom) - KOLEJNOSC.indexOf(b.poziom)).map((x, i) => (
                <div className={`desk-item p-${x.poziom}`} key={i}>
                  <span className="desk-ico" />
                  <span className="desk-text">{x.tekst}</span>
                  {x.link && <a className="btn small" href={x.link}>{x.akcja ?? "Otwórz"}</a>}
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
