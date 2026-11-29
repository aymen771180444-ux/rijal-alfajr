import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';

/**
 * Navigation bar with an optional iOS large title. `leading` / `trailing` hold buttons;
 * `inline` is a small centered title for screens without a large one.
 */
export function NavBar({
  title,
  titleTestId,
  subtitle,
  leading,
  trailing,
  inline,
  inlineTestId,
  className,
}: {
  title?: ReactNode;
  titleTestId?: string;
  subtitle?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  inline?: ReactNode;
  inlineTestId?: string;
  className?: string;
}) {
  return (
    <header className={`ui-navbar${className ? ` ${className}` : ''}`}>
      {(leading || trailing || inline) && (
        <div className="ui-navbar-bar">
          <div className="ui-navbar-side">{leading}</div>
          {inline && (
            <div className="ui-navbar-inline" data-testid={inlineTestId}>
              {inline}
            </div>
          )}
          <div className="ui-navbar-side">{trailing}</div>
        </div>
      )}
      {title && (
        <div className="ui-navbar-large">
          <h1 className="t-large-title" data-testid={titleTestId}>
            {title}
          </h1>
          {subtitle && <p className="t-subhead t-secondary ui-navbar-sub">{subtitle}</p>}
        </div>
      )}
    </header>
  );
}

/** iOS back button: chevron (mirrored in RTL) + label, in the tint color. */
export function BackButton({
  label,
  onClick,
  testId,
}: {
  label: string;
  onClick: () => void;
  testId?: string;
}) {
  return (
    <button type="button" className="ui-back" onClick={onClick} data-testid={testId}>
      <ChevronLeft className="ui-flip" size={26} strokeWidth={2.25} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
