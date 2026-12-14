import type { ReactNode } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';

/**
 * The project's only contact channels (owner decision 2026-12-14: no support e-mail).
 * Opened in a new tab; nothing is shared from the app (no in-app sharing).
 */
export const CONTACT_LINKS = [
  {
    id: 'instagram',
    name: 'Instagram',
    handle: '@rijal.al.fajr',
    url: 'https://www.instagram.com/rijal.al.fajr',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    handle: '@rijal.al.fajr',
    url: 'https://www.tiktok.com/@rijal.al.fajr',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    handle: 'Rijal Al-Fajr',
    url: 'https://www.facebook.com/profile.php?id=61597112097778',
  },
] as const;

function Glyph({ id }: { id: (typeof CONTACT_LINKS)[number]['id'] }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (id === 'instagram')
    return (
      <svg {...common}>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
      </svg>
    );
  if (id === 'tiktok')
    return (
      <svg {...common}>
        <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
        <path d="M14 3c.5 2.6 2.4 4.4 5 4.6" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M14.5 8H16V4.5h-2.2C11.6 4.5 10.5 6 10.5 8v2H8.5v3.4h2V20h3.4v-6.6h2.2l.4-3.4h-2.6V8.6c0-.4.2-.6.6-.6Z" />
    </svg>
  );
}

/** Instagram, TikTok and Facebook rows (open in a new tab). Test ids: `contact-<id>`. */
export function ContactLinks({ header, footer }: { header?: ReactNode; footer?: ReactNode }) {
  return (
    <section className="ui-group">
      {header && <h3 className="ui-group-header">{header}</h3>}
      <div className="ui-group-body" data-testid="contact-links">
        {CONTACT_LINKS.map((l) => (
          <a
            key={l.id}
            className="ui-row ui-row-has-icon ui-link-row"
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`contact-${l.id}`}
          >
            <span className={`ui-row-icon ui-brand-${l.id}`} aria-hidden="true">
              <Glyph id={l.id} />
            </span>
            <span className="ui-row-main">
              <span className="ui-row-title">{l.name}</span>
              <span className="ui-row-sub">
                {/* LTR handle, isolated so the row keeps the page's alignment (RTL in Arabic). */}
                <bdi dir="ltr">{l.handle}</bdi>
              </span>
            </span>
            <ExternalLink className="ui-row-chevron" size={18} strokeWidth={2} aria-hidden="true" />
          </a>
        ))}
      </div>
      {footer && <div className="ui-group-footer">{footer}</div>}
    </section>
  );
}

export interface FaqItem {
  q: string;
  a: string;
}

/** Questions and answers that open in place (native <details>: works with keyboard and screen readers). */
export function Faq({
  items,
  header,
  testId = 'faq',
}: {
  items: FaqItem[];
  header?: ReactNode;
  testId?: string;
}) {
  return (
    <section className="ui-group">
      {header && <h3 className="ui-group-header">{header}</h3>}
      <div className="ui-group-body" data-testid={testId}>
        {items.map((it, n) => (
          <details key={n} className="ui-faq" data-testid={`${testId}-${n}`}>
            <summary className="ui-row">
              <span className="ui-row-main">
                <span className="ui-row-title">{it.q}</span>
              </span>
              <ChevronDown
                className="ui-faq-chevron"
                size={18}
                strokeWidth={2.25}
                aria-hidden="true"
              />
            </summary>
            <p className="ui-faq-answer t-subhead t-secondary">{it.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** Plain paragraphs inside a list group (About us). */
export function TextBlock({
  header,
  paragraphs,
  testId,
}: {
  header?: ReactNode;
  paragraphs: string[];
  testId?: string;
}) {
  return (
    <section className="ui-group">
      {header && <h3 className="ui-group-header">{header}</h3>}
      <div className="ui-group-body ui-text-block" data-testid={testId}>
        {paragraphs.map((p, n) => (
          <p key={n} className="t-subhead">
            {p}
          </p>
        ))}
      </div>
    </section>
  );
}
