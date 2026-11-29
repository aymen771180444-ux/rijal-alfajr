import type { AriaRole, ReactNode } from 'react';
import { Check, ChevronRight } from 'lucide-react';

/** iOS "inset grouped" section: optional header and footer around a rounded translucent list. */
export function ListGroup({
  header,
  footer,
  children,
  testId,
  className,
  role,
  ariaLabel,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  testId?: string;
  className?: string;
  role?: AriaRole;
  ariaLabel?: string;
}) {
  return (
    <section className={`ui-group${className ? ` ${className}` : ''}`}>
      {header && <h3 className="ui-group-header">{header}</h3>}
      <div className="ui-group-body" data-testid={testId} role={role} aria-label={ariaLabel}>
        {children}
      </div>
      {footer && <div className="ui-group-footer">{footer}</div>}
    </section>
  );
}

export interface ListRowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** SF-Symbol-like icon shown in a small rounded tile. */
  icon?: ReactNode;
  /** Raw leading content (flag, avatar). */
  leading?: ReactNode;
  detail?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
  checked?: boolean;
  tone?: 'default' | 'tint' | 'danger';
  onClick?: () => void;
  disabled?: boolean;
  testId?: string;
  role?: AriaRole;
  selected?: boolean;
  ariaLabel?: string;
  className?: string;
}

/** One row of a ListGroup. A button when it has `onClick`, otherwise a plain row. */
export function ListRow({
  title,
  subtitle,
  icon,
  leading,
  detail,
  trailing,
  chevron,
  checked,
  tone = 'default',
  onClick,
  disabled,
  testId,
  role,
  selected,
  ariaLabel,
  className,
}: ListRowProps) {
  const cls = [
    'ui-row',
    icon || leading ? 'ui-row-has-icon' : '',
    tone === 'tint' ? 'ui-row-tint' : tone === 'danger' ? 'ui-row-danger' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  const content = (
    <>
      {icon && (
        <span className="ui-row-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      {leading}
      <span className="ui-row-main">
        <span className="ui-row-title">{title}</span>
        {subtitle && <span className="ui-row-sub">{subtitle}</span>}
      </span>
      {detail !== undefined && detail !== null && <span className="ui-row-detail">{detail}</span>}
      {trailing}
      {checked !== undefined && (
        <span className="ui-row-check" aria-hidden="true" style={{ minInlineSize: 22 }}>
          {checked && <Check size={22} strokeWidth={2.5} />}
        </span>
      )}
      {chevron && (
        <ChevronRight
          className="ui-row-chevron ui-flip"
          size={20}
          strokeWidth={2.25}
          aria-hidden="true"
        />
      )}
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        className={cls}
        onClick={onClick}
        disabled={disabled}
        data-testid={testId}
        role={role}
        aria-selected={role === 'option' ? !!selected : undefined}
        aria-checked={role === 'radio' || role === 'checkbox' ? !!checked : undefined}
        aria-label={ariaLabel}
      >
        {content}
      </button>
    );
  }
  return (
    <div className={cls} data-testid={testId} role={role} aria-label={ariaLabel}>
      {content}
    </div>
  );
}

/** Form row: label on the leading side, the control (usually `.ui-input`) fills the rest. */
export function FieldRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <label className="ui-row ui-field">
      <span className="ui-field-label">{label}</span>
      {children}
    </label>
  );
}

/** Row that stacks its content (a segmented control or chips inside a list group). */
export function BlockRow({ children, label }: { children: ReactNode; label?: ReactNode }) {
  return (
    <div className="ui-row ui-row-stack">
      {label && <span className="ui-row-sub">{label}</span>}
      {children}
    </div>
  );
}
