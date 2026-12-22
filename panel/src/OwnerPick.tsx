import { memberClass, type Member } from "./team";
export function OwnerPick({ members, value, onChange, empty, title }: {
    members: Member[];
    value?: string;
    onChange: (id: string) => void;
    empty?: string;
    title?: string;
}) {
    const member = members.find((item) => item.id === value);
    return <label className={`owner-tag owner-pick ${memberClass(member)}`} title={title ?? "Przypisz osobę z zakładki Zespół"}>
    <select value={value ?? ""} onChange={(event) => onChange(event.target.value)} onClick={(event) => event.stopPropagation()}>
      {empty !== undefined && <option value="">{empty}</option>}
      {members.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
  </label>;
}
