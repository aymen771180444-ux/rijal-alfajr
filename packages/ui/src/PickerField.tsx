import { useState, type ReactNode } from 'react';
import { ListRow } from './List';
import { PickerList, type PickerItem } from './PickerList';
import { Sheet, useSheetClose } from './Sheet';

/** Strings every picker needs; the apps pass them from i18n. */
export interface PickerLabels {
  search: string;
  empty: string;
  clear: string;
  close: string;
}

/**
 * A list-group row ("Country   Algeria  >") that opens a bottom sheet with a PickerList.
 * Choosing a row selects it, then the sheet slides away.
 */
export function PickerField({
  label,
  sheetTitle,
  value,
  onChange,
  items,
  placeholder,
  labels,
  testId,
  searchable = true,
  disabled,
  icon,
  display,
}: {
  label: ReactNode;
  sheetTitle: string;
  value: string;
  onChange: (value: string) => void;
  items: PickerItem[];
  placeholder: string;
  labels: PickerLabels;
  /** Row test id; the sheet is `${testId}-sheet`, rows `${testId}-option-${value}`. */
  testId?: string;
  searchable?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  /** Custom rendering of the chosen value in the row. */
  display?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const chosen = items.find((i) => i.value === value);
  return (
    <>
      <ListRow
        title={label}
        icon={icon}
        detail={
          display ??
          (chosen ? (
            <>
              {chosen.leading}
              <span>{chosen.label}</span>
            </>
          ) : (
            <span className="ui-row-placeholder">{placeholder}</span>
          ))
        }
        chevron
        disabled={disabled}
        onClick={() => setOpen(true)}
        testId={testId}
      />
      {open && (
        <Sheet
          title={sheetTitle}
          onClose={() => setOpen(false)}
          size="large"
          closeLabel={labels.close}
          testId={testId ? `${testId}-sheet` : undefined}
        >
          <SheetPicker
            items={items}
            value={value}
            onChange={onChange}
            ariaLabel={sheetTitle}
            testId={testId}
            labels={searchable ? labels : undefined}
          />
        </Sheet>
      )}
    </>
  );
}

function SheetPicker({
  items,
  value,
  onChange,
  ariaLabel,
  testId,
  labels,
}: {
  items: PickerItem[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  testId?: string;
  labels?: PickerLabels;
}) {
  const close = useSheetClose();
  return (
    <PickerList
      items={items}
      value={value}
      ariaLabel={ariaLabel}
      testId={testId}
      search={
        labels
          ? { placeholder: labels.search, empty: labels.empty, clearLabel: labels.clear }
          : undefined
      }
      onSelect={(v) => {
        onChange(v);
        close();
      }}
    />
  );
}
