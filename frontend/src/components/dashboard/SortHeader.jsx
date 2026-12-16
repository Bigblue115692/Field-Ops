import Icon from "../common/Icon.jsx";

export default function SortHeader({ label, field, sort, onSort }) {
  const active = sort.field === field;
  return (
    <th scope="col" aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className="px-4 py-3 text-left font-semibold">
      <button type="button" onClick={() => onSort(field)} className="inline-flex items-center gap-1.5 hover:text-white">
        {label}
        <Icon name="sort" className={`h-3.5 w-3.5 ${active ? "text-blue-400" : "text-slate-500"}`} />
      </button>
    </th>
  );
}
