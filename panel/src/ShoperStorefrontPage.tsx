
import { Calculator, CalendarClock, Gauge } from "lucide-react";
import { OptimizationView } from "./OptimizationView";

import { KalkulatorPage, MarketplaceHub, shoperMarket } from "./MarketplaceHub";
import { PlannedView } from "./PlannedView";
import { useFirmaTasks } from "./FirmaTasks";
import "./shoper.css";
export function ShoperStorefrontPage() {
    const openTasks = useFirmaTasks("sklepgl").filter((task) => !task.completedAt).length;
    return <MarketplaceHub market={shoperMarket} start="todo" hide={["pulpit", "kalendarz", "asortyment", "zamowienia", "regularne", "zespol"]} stats={(go) => <>
      <button onClick={() => go("todo")}><b className="is-orange">{openTasks}</b><span>zadań do zrobienia</span></button>
    </>} extra={[
            { id: "kalkulator", label: "Kalkulator kartonów", icon: Calculator, after: "cennik", render: () => <KalkulatorPage embedded/> },
            { id: "optymalizacja", label: "Optymalizacja", icon: Gauge, after: "todo", render: () => <OptimizationView prefix="shoper"/> },
            { id: "zaplanowane", label: "Zaplanowane", icon: CalendarClock, after: "regularne", render: () => <PlannedView storageKey="shoper:zaplanowane"/> },
        ]}/>;
}
