import { useMemo, useState, type ReactNode } from 'react';
import { ListRow } from './List';
import { PickerList, type PickerItem } from './PickerList';
import type { PickerLabels } from './PickerField';
import { Sheet, useSheetClose } from './Sheet';

function zonePart(name: string, which: 'city' | 'area'): string {
  const parts = name.split('/');
  const city = parts[parts.length - 1]!.replace(/_/g, ' ');
  return which === 'city' ? city : parts.slice(0, -1).join(' / ').replace(/_/g, ' ');
}

function formatPart(zone: string, lang: string, style: 'shortOffset' | 'longGeneric'): string {
  try {
    const parts = new Intl.DateTimeFormat(lang, {
      timeZone: zone,
      timeZoneName: style,
    }).formatToParts(new Date());
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
  } catch {
    return '';
  }
}

/** Short label for a zone, e.g. "Algiers · GMT+1". */
export function timeZoneLabel(zone: string): string {
  const off = formatPart(zone, 'en', 'shortOffset');
  return off ? `${zonePart(zone, 'city')} · ${off}` : zonePart(zone, 'city');
}

/**
 * Time zone row + searchable sheet. Rows show the city, the localized zone name and the GMT offset.
 * Test ids: row `${testId}`, sheet `${testId}-sheet`, rows `${testId}-option-${zone}`.
 */
export function TimeZonePicker({
  label,
  value,
  onChange,
  zones,
  lang,
  labels,
  testId,
  icon,
}: {
  label: string;
  value: string;
  onChange: (zone: string) => void;
  zones: string[];
  lang: string;
  labels: PickerLabels;
  testId?: string;
  icon?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ListRow
        title={label}
        icon={icon}
        detail={<span dir="ltr">{timeZoneLabel(value)}</span>}
        chevron
        onClick={() => setOpen(true)}
        testId={testId}
      />
      {open && (
        <Sheet
          title={label}
          size="large"
          onClose={() => setOpen(false)}
          closeLabel={labels.close}
          testId={testId ? `${testId}-sheet` : undefined}
        >
          <ZoneList
            zones={zones}
            value={value}
            onChange={onChange}
            lang={lang}
            labels={labels}
            testId={testId}
            ariaLabel={label}
          />
        </Sheet>
      )}
    </>
  );
}

function ZoneList({
  zones,
  value,
  onChange,
  lang,
  labels,
  testId,
  ariaLabel,
}: {
  zones: string[];
  value: string;
  onChange: (zone: string) => void;
  lang: string;
  labels: PickerLabels;
  testId?: string;
  ariaLabel: string;
}) {
  const close = useSheetClose();
  // Built only while the sheet is open (hundreds of zones).
  const items = useMemo<PickerItem[]>(() => {
    const list = zones.map((z) => ({
      value: z,
      label: zonePart(z, 'city'),
      subtitle: formatPart(z, lang, 'longGeneric') || zonePart(z, 'area'),
      detail: formatPart(z, 'en', 'shortOffset'),
      keywords: [z, zonePart(z, 'area')],
    }));
    // The chosen zone first, like iOS shows the current setting.
    const i = list.findIndex((x) => x.value === value);
    if (i > 0) list.unshift(...list.splice(i, 1));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zones, lang]);
  return (
    <PickerList
      items={items}
      value={value}
      ariaLabel={ariaLabel}
      testId={testId}
      search={{ placeholder: labels.search, empty: labels.empty, clearLabel: labels.clear }}
      onSelect={(z) => {
        onChange(z);
        close();
      }}
    />
  );
}
