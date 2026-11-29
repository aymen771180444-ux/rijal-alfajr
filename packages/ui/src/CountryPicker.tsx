import { useMemo, type ReactNode } from 'react';
import { Globe } from 'lucide-react';
import { COUNTRIES, CountryFlag, countryName } from './countries';
import { PickerField, type PickerLabels } from './PickerField';
import type { PickerItem } from './PickerList';

const SEARCH_LANGS = ['ar', 'en', 'fr'];

/**
 * Country row + sheet: SVG flag, localized name, search in any of our languages
 * ("جزا", "alg" and "Algérie" all find Algeria). `any` adds a first "Any country" row (value '').
 */
export function CountryPicker({
  value,
  onChange,
  lang,
  label,
  placeholder,
  labels,
  testId,
  countries = COUNTRIES,
  any,
  icon,
}: {
  value: string;
  onChange: (code: string) => void;
  lang: string;
  label: string;
  placeholder: string;
  labels: PickerLabels;
  testId?: string;
  countries?: readonly string[];
  any?: string;
  icon?: ReactNode;
}) {
  const items = useMemo<PickerItem[]>(() => {
    const list = countries
      .map((code) => ({
        value: code,
        label: countryName(code, lang),
        leading: <CountryFlag code={code} />,
        keywords: SEARCH_LANGS.filter((l) => l !== lang).map((l) => countryName(code, l)),
      }))
      .sort((a, b) => a.label.localeCompare(b.label, lang));
    if (any !== undefined) {
      list.unshift({
        value: '',
        label: any,
        leading: (
          <span className="ui-flag ui-flag-blank">
            <Globe size={15} strokeWidth={2} />
          </span>
        ),
        keywords: [],
      });
    }
    return list;
  }, [countries, lang, any]);

  const display =
    value === '' && any !== undefined ? (
      <span>{any}</span>
    ) : value ? (
      <>
        <CountryFlag code={value} small />
        <span>{countryName(value, lang)}</span>
      </>
    ) : (
      <span className="ui-row-placeholder">{placeholder}</span>
    );

  return (
    <PickerField
      label={label}
      sheetTitle={label}
      value={value}
      onChange={onChange}
      items={items}
      placeholder={placeholder}
      labels={labels}
      testId={testId}
      display={display}
      icon={icon}
    />
  );
}
