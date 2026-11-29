import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CircleX, Search } from 'lucide-react';
import { normalizeName } from '@rijal/core';
import { ListRow } from './List';

/**
 * Folds text for search: Arabic via normalizeName (tashkeel, hamza forms, ى/ة), then lower case
 * and Latin accents removed ("Algérie" matches "algerie").
 */
export function foldSearch(text: string): string {
  return normalizeName(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[_/,.()-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface PickerItem {
  value: string;
  label: string;
  subtitle?: string;
  detail?: string;
  leading?: ReactNode;
  /** Extra words that should find this row (names in other languages, codes). */
  keywords?: string[];
}

/** True when every word of the query appears in the item's label or keywords. */
export function matchesQuery(item: PickerItem, query: string): boolean {
  const q = foldSearch(query);
  if (!q) return true;
  const hay = foldSearch(
    [item.label, item.subtitle ?? '', item.value, ...(item.keywords ?? [])].join(' '),
  );
  return q.split(' ').every((w) => hay.includes(w));
}

export function SearchField({
  value,
  onChange,
  placeholder,
  clearLabel,
  testId,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  clearLabel: string;
  testId?: string;
}) {
  return (
    <div className="ui-search">
      <Search size={18} strokeWidth={2} aria-hidden="true" />
      <input
        className="ui-input"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        data-testid={testId}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          className="ui-search-clear"
          aria-label={clearLabel}
          onClick={() => onChange('')}
        >
          <CircleX size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Selectable inset-grouped list with a checkmark on the chosen row and an optional search. */
export function PickerList({
  items,
  value,
  onSelect,
  ariaLabel,
  testId,
  search,
}: {
  items: PickerItem[];
  value: string | null;
  onSelect: (value: string) => void;
  ariaLabel: string;
  /** Test id prefix: `${testId}-list`, `${testId}-search`, `${testId}-option-${value}`. */
  testId?: string;
  search?: { placeholder: string; empty: string; clearLabel: string };
}) {
  const [query, setQuery] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  // Like iOS, open with the current choice in view.
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'center' });
  }, []);
  const shown = useMemo(
    () => (query ? items.filter((i) => matchesQuery(i, query)) : items),
    [items, query],
  );
  return (
    <div className="ui-picker">
      {search && (
        <div className="ui-picker-search">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={search.placeholder}
            clearLabel={search.clearLabel}
            testId={testId ? `${testId}-search` : undefined}
          />
        </div>
      )}
      {shown.length === 0 && search ? (
        <p
          className="ui-picker-empty t-callout"
          data-testid={testId ? `${testId}-empty` : undefined}
        >
          {search.empty}
        </p>
      ) : (
        <div
          className="ui-group-body"
          ref={listRef}
          role="listbox"
          aria-label={ariaLabel}
          data-testid={testId ? `${testId}-list` : undefined}
        >
          {shown.map((i) => (
            <ListRow
              key={i.value}
              role="option"
              selected={i.value === value}
              leading={i.leading}
              title={i.label}
              subtitle={i.subtitle}
              detail={i.detail}
              checked={i.value === value}
              onClick={() => onSelect(i.value)}
              testId={testId ? `${testId}-option-${i.value}` : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
