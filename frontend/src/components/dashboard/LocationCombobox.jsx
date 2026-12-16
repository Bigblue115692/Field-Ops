import { useId, useMemo, useState } from "react";
import { formatAddress } from "../../utils/format.js";
import { FormField } from "../common/FormField.jsx";
import Icon from "../common/Icon.jsx";

const MAX_OPTIONS = 50;

// Searchable dropdown of existing locations (ARIA combobox pattern).
// `value` is the selected location id or null; typing clears the selection.
export default function LocationCombobox({ label = "Job site address", locations, value, onChange, error, disabled }) {
  const id = useId();
  const listId = `${id}-list`;
  const selected = locations.find((l) => l.id === value) || null;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return locations.filter((l) => !q || formatAddress(l).toLowerCase().includes(q)).slice(0, MAX_OPTIONS);
  }, [locations, query]);

  const choose = (location) => {
    onChange(location.id);
    setQuery("");
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && open && matches[active]) {
      e.preventDefault();
      choose(matches[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const shown = open ? query : selected ? formatAddress(selected) : query;

  return (
    <FormField label={label} error={error} id={id}>
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          placeholder="Search addresses…"
          className="field-input pl-9"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && matches[active] ? `${listId}-${matches[active].id}` : undefined}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          disabled={disabled}
          value={shown}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
            if (value != null) onChange(null);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {open && (
          <ul
            id={listId}
            role="listbox"
            aria-label="Matching addresses"
            className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-white/10 bg-navy-900 py-1 shadow-xl"
          >
            {matches.length === 0 ? (
              <li className="px-3 py-2 text-sm text-slate-500">No matching addresses</li>
            ) : (
              matches.map((l, i) => (
                <li
                  key={l.id}
                  id={`${listId}-${l.id}`}
                  role="option"
                  aria-selected={l.id === value}
                  // mousedown, not click: it fires before the input's blur closes the list.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(l);
                  }}
                  onMouseEnter={() => setActive(i)}
                  className={`cursor-pointer px-3 py-2 text-sm ${i === active ? "bg-blue-600/30 text-white" : "text-slate-200"}`}
                >
                  {formatAddress(l)}
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </FormField>
  );
}
