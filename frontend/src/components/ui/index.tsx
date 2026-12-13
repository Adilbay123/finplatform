import { forwardRef, useEffect, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { Loader2, X, type LucideIcon } from 'lucide-react';
import { tr } from '../../i18n';

/* Компоненты повторяют страницу Components в Figma: Button, Input, Select, Card, Badge, Modal, Tabs. */

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: LucideIcon;
  full?: boolean;
}
const variants: Record<Variant, string> = {
  primary: 'bg-brand text-ink-on-brand hover:bg-brand/90 shadow-sm',
  secondary: 'border border-line bg-surface text-ink hover:bg-subtle',
  ghost: 'text-ink-muted hover:bg-subtle hover:text-ink',
  danger: 'bg-danger text-white hover:bg-danger/90',
};
const sizes = { sm: 'h-9 px-3 text-sm gap-1.5', md: 'h-11 px-4 text-sm gap-2', lg: 'h-12 px-5 text-base gap-2' };

export function Button({ variant = 'primary', size = 'md', loading, icon: Icon, full, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx('inline-flex shrink-0 items-center justify-center rounded-md font-medium transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-60', variants[variant], sizes[size], full && 'w-full', className)}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon && <Icon className="h-4 w-4" />}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button aria-label={label} title={label} {...rest} className={cx('inline-flex h-10 w-10 items-center justify-center rounded-md text-ink-muted transition hover:bg-subtle hover:text-ink', className)}>
      <Icon className="h-5 w-5" />
    </button>
  );
}

interface FieldProps { label?: string; error?: string; hint?: string; icon?: LucideIcon }
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & FieldProps>(function Input(
  { label, error, hint, icon: Icon, className, id, ...rest }, ref,
) {
  const autoId = useId();
  const fid = id ?? autoId;
  return (
    <div className={className}>
      {label && <label htmlFor={fid} className="label">{label}</label>}
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />}
        <input ref={ref} id={fid} aria-invalid={!!error} aria-describedby={error ? `${fid}-err` : undefined} {...rest} className={cx('field', Icon && 'pl-9', error && 'field-error')} />
      </div>
      {error ? <p id={`${fid}-err`} className="mt-1.5 text-xs font-medium text-danger">{tr(error)}</p> : hint && <p className="mt-1.5 text-xs text-ink-muted">{tr(hint)}</p>}
    </div>
  );
});

export function Select({ label, error, className, id, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & FieldProps) {
  const autoId = useId();
  const fid = id ?? autoId;
  return (
    <div className={className}>
      {label && <label htmlFor={fid} className="label">{label}</label>}
      <select id={fid} aria-invalid={!!error} {...rest} className={cx('field appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9', error && 'field-error')}
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748B' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}>
        {children}
      </select>
      {error && <p className="mt-1.5 text-xs font-medium text-danger">{tr(error)}</p>}
    </div>
  );
}

export function Card({ className, children, title, action }: { className?: string; children: ReactNode; title?: string; action?: ReactNode }) {
  return (
    <section className={cx('card p-4 sm:p-5', className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

type Tone = 'neutral' | 'brand' | 'success' | 'danger' | 'warning';
const tones: Record<Tone, string> = {
  neutral: 'bg-subtle text-ink-muted', brand: 'bg-brand-subtle text-brand-text',
  success: 'bg-success-subtle text-success', danger: 'bg-danger-subtle text-danger', warning: 'bg-warning-subtle text-warning',
};
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>;
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; size?: 'md' | 'lg' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fade-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx('pop-in safe-bottom flex max-h-[92vh] w-full flex-col rounded-t-xl bg-surface shadow-modal sm:rounded-xl', size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <IconButton icon={X} label={tr('Закрыть')} onClick={onClose} className="-mr-2" />
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 sm:flex-row sm:justify-end">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, text, confirmText = tr('Удалить'), onConfirm, onClose, loading }: { open: boolean; title: string; text: string; confirmText?: string; onConfirm: () => void; onClose: () => void; loading?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title={title} footer={<>
      <Button variant="secondary" onClick={onClose}>{tr('Отмена')}</Button>
      <Button variant="danger" onClick={onConfirm} loading={loading}>{confirmText}</Button>
    </>}>
      <p className="text-sm text-ink-muted">{text}</p>
    </Modal>
  );
}

export function Tabs<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { value: T; label: string }[]; className?: string }) {
  return (
    <div role="tablist" className={cx('inline-flex rounded-md bg-subtle p-1', className)}>
      {items.map((i) => (
        <button key={i.value} role="tab" aria-selected={value === i.value} onClick={() => onChange(i.value)}
          className={cx('whitespace-nowrap rounded-[7px] px-3 py-1.5 text-sm font-medium transition', value === i.value ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink')}>
          {i.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-subtle text-brand-text"><Icon className="h-7 w-7" /></div>
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-ink-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ label = tr('Загрузка…') }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-muted"><Loader2 className="h-5 w-5 animate-spin" />{label}</div>;
}

export function ErrorBanner({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-lg border border-danger/30 bg-danger-subtle p-4 text-sm text-danger sm:flex-row sm:items-center sm:justify-between">
      <span>{tr(text)}</span>
      {onRetry && <Button size="sm" variant="secondary" onClick={onRetry}>{tr('Повторить')}</Button>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="h1">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function KpiCard({ label, value, icon: Icon, tone = 'brand', note }: { label: string; value: string; icon: LucideIcon; tone?: Tone; note?: string }) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-ink-muted">{label}</span>
        <span className={cx('flex h-9 w-9 items-center justify-center rounded-md', tones[tone])}><Icon className="h-[18px] w-[18px]" /></span>
      </div>
      <div className="num mt-3 text-[22px] font-semibold leading-8 tracking-tight sm:text-[28px] sm:leading-9">{value}</div>
      {note && <div className="mt-1 text-xs text-ink-muted">{tr(note)}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cx('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition', checked ? 'bg-brand' : 'bg-line-strong')}>
      <span className={cx('inline-block h-5 w-5 rounded-full bg-white shadow transition', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
    </button>
  );
}

export { cx };
