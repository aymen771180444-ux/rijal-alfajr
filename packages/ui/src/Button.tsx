import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'filled' | 'tinted' | 'gray' | 'plain' | 'destructive' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'large' | 'medium' | 'small';
  block?: boolean;
  icon?: ReactNode;
  testId?: string;
}

const VARIANT: Record<ButtonVariant, string> = {
  filled: 'ui-btn-filled',
  tinted: 'ui-btn-tinted',
  gray: 'ui-btn-gray',
  plain: 'ui-btn-plain',
  destructive: 'ui-btn-destructive',
  danger: 'ui-btn-destructive-filled',
};

/** iOS button: filled gold primary, tinted secondary, plain text, destructive. */
export function Button({
  variant = 'filled',
  size = 'large',
  block = size === 'large',
  icon,
  testId,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const cls = [
    'ui-btn',
    VARIANT[variant],
    size === 'medium' ? 'ui-btn-medium' : size === 'small' ? 'ui-btn-small' : '',
    block ? 'ui-btn-block' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button type={type} className={cls} data-testid={testId} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  testId?: string;
  children: ReactNode;
}

/** Round translucent 44 px icon button (navigation bar actions). */
export function IconButton({
  label,
  testId,
  children,
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={`ui-icon-btn${className ? ` ${className}` : ''}`}
      aria-label={label}
      title={label}
      data-testid={testId}
      {...rest}
    >
      {children}
    </button>
  );
}
