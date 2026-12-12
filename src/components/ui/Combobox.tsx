// One list-of-values control for every form: a field-styled trigger and a styled list, searchable when the
// list is long. Replaces native <select> and <datalist>, whose pop-ups look different on every system.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import "./combobox.css";

export type Option = { value: string; label: string; hint?: string };

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

export const toOptions = (values: readonly string[] | Record<string, string>): Option[] =>
  Array.isArray(values) ? values.map((value) => ({ value, label: value })) : Object.entries(values).map(([value, label]) => ({ value, label }));

type Props = {
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  /** A text box that filters the list; on by default for more than 8 options. */
  searchable?: boolean;
  /** Keeps typed text that matches no option (a place name the list does not have). */
  allowCustom?: boolean;
  /** An empty first option, to clear the value. */
  clearable?: boolean;
  ariaLabel?: string;
};

export function Combobox({ value, options, onChange, disabled, placeholder = "Choose…", searchable, allowCustom, clearable, ariaLabel }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();
  const search = searchable ?? options.length > 8;
  const selected = options.find((option) => option.value === value);
  const shownLabel = selected?.label ?? value;

  const items = useMemo(() => {
    const q = plain(query.trim());
    const found = q ? options.filter((option) => plain(option.label).includes(q)) : options;
    return clearable && !q ? [{ value: "", label: "—" }, ...found] : found;
  }, [options, query, clearable]);

  const close = (keepTyped = false) => {
    if (keepTyped && allowCustom && query.trim() && !items.some((item) => plain(item.label) === plain(query.trim()))) onChange(query.trim());
    setOpen(false);
    setQuery("");
  };
  const pick = (option: Option) => {
    onChange(option.value);
    setOpen(false);
    setQuery("");
  };
  const show = () => {
    if (disabled) return;
    setOpen(true);
    setActive(Math.max(0, items.findIndex((item) => item.value === value)));
  };

  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) close(true);
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  });

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKey = (event: KeyboardEvent) => {
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "Enter" || (!search && event.key === " ")) {
        event.preventDefault();
        show();
      }
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current) => Math.min(items.length - 1, current + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => Math.max(0, current - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (items[active]) pick(items[active]);
      else close(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") close(true);
  };

  return (
    <div className={`fm-combo${open ? " is-open" : ""}${disabled ? " is-disabled" : ""}`} ref={box}>
      {search ? (
        <div className="fm-combo-field" onMouseDown={(event) => event.target !== input.current && event.preventDefault()} onClick={() => (open ? input.current?.focus() : (show(), input.current?.focus()))}>
          {open && <Search size={14} className="fm-combo-lead" aria-hidden="true" />}
          <input
            ref={input}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-label={ariaLabel}
            disabled={disabled}
            value={open ? query : shownLabel}
            placeholder={open ? shownLabel || "Search…" : placeholder}
            onFocus={show}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
              setOpen(true);
            }}
            onKeyDown={onKey}
          />
          <ChevronDown size={16} className="fm-combo-chevron" aria-hidden="true" />
        </div>
      ) : (
        <button
          type="button"
          className="fm-combo-field"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={ariaLabel}
          disabled={disabled}
          onClick={() => (open ? close() : show())}
          onKeyDown={onKey}
        >
          <span className={selected || value ? "fm-combo-value" : "fm-combo-value is-empty"}>{shownLabel || placeholder}</span>
          <ChevronDown size={16} className="fm-combo-chevron" aria-hidden="true" />
        </button>
      )}
      {open && (
        <ul className="fm-combo-list" role="listbox" id={listId} ref={list} onMouseDown={(event) => event.preventDefault()}>
          {items.length === 0 ? (
            <li className="fm-combo-empty">{allowCustom && query.trim() ? `Use “${query.trim()}”` : "No match"}</li>
          ) : (
            items.map((item, index) => (
              <li
                key={item.value || "_none"}
                role="option"
                data-index={index}
                aria-selected={item.value === value}
                className={index === active ? "is-active" : undefined}
                onMouseEnter={() => setActive(index)}
                onClick={() => pick(item)}
              >
                <span>
                  {item.label}
                  {item.hint && <small>{item.hint}</small>}
                </span>
                {item.value === value && item.value !== "" && <Check size={15} aria-hidden="true" />}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
