import { useContext } from "react";
import { Link } from "react-router-dom";
import { DataScopeContext, isoDate } from "./store";
import { freshColor, useFreshness } from "./freshness";
type Satellite = {
    to: string;
    value: string;
    label: string;
    color: string;
    orbit: 0 | 1;
    phase: number;
};
const orbits = [{ radius: 150, duration: 70 }, { radius: 104, duration: 46 }];
export function HeroGalaxy() {
    const recording = useContext(DataScopeContext) === "demo";
    const { items } = useFreshness();
    const short = (state: string, missing: string[]) => state === "ok" ? "Aktualne" : state === "today" ? "Dziś uzupełnij" : `Brak ${missing.filter((day) => day < isoDate()).length} dni`;
    const satellites: Satellite[] = recording ? [
        { to: "/zespol", value: "42 h", label: "godziny pracy", color: "#719bf7", orbit: 0, phase: 0 },
        { to: "/youtube", value: "12 400 zł", label: "przychód pokazowy", color: "#f2c94c", orbit: 0, phase: 0.5 },
        { to: "/budzet", value: "78%", label: "budżet pokryty", color: "#66d39a", orbit: 1, phase: 0.25 },
        { to: "/wiedza", value: "64%", label: "książka", color: "#e58fd1", orbit: 1, phase: 0.75 },
    ] : items.map((item, index) => ({ to: item.to, value: short(item.state, item.missing), label: item.label, color: freshColor[item.state], orbit: index === 1 ? 1 : 0, phase: [0, 0.25, 0.55][index] }));
    const worst = recording ? "ok" : items.some((item) => item.state === "late") ? "late" : items.some((item) => item.state === "today") ? "today" : "ok";
    return <div className="hero-galaxy" aria-label="Ten miesiąc w skrócie">
    {Array.from({ length: 22 }, (_, index) => <i key={index} className="hero-star" style={{ left: `${(index * 37) % 100}%`, top: `${(index * 53) % 100}%`, animationDelay: `${(index % 7) * 0.6}s` }}/>)}
    <div className={`hero-planet is-${worst}`}><span /></div>
    <div className="hero-orbit-plane">
      {orbits.map((orbit, index) => <span key={index} className="hero-orbit-ring" style={{ width: orbit.radius * 2, height: orbit.radius * 2 }}/>)}
      {satellites.map((satellite) => {
            const orbit = orbits[satellite.orbit];
            const delay = `${-satellite.phase * orbit.duration}s`;
            return <div key={satellite.to} className="hero-spinner" style={{ animationDuration: `${orbit.duration}s`, animationDelay: delay }}>
          <div className="hero-arm" style={{ transform: `translateX(${orbit.radius}px)` }}>
            <Link to={satellite.to} className="hero-satellite" style={{ animationDuration: `${orbit.duration}s`, animationDelay: delay, "--sat": satellite.color } as React.CSSProperties}>
              <i /><strong>{satellite.value}</strong><small>{satellite.label}</small>
            </Link>
          </div>
        </div>;
        })}
    </div>
  </div>;
}
