import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { X } from 'lucide-react'
import { t } from '../lib/i18n'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

type Variant = 'default' | 'outline' | 'ghost' | 'destructive'
const VARIANTS: Record<Variant, string> = {
  default: 'bg-primary text-primary-foreground',
  outline: 'border border-input bg-background',
  ghost: '',
  destructive: 'text-destructive border border-input',
}

export function Button({ variant = 'default', full, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; full?: boolean }) {
  return (
    <button
      type="button"
      {...p}
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-medium transition-opacity active:opacity-70 disabled:opacity-40',
        VARIANTS[variant],
        full && 'w-full',
        className,
      )}
    />
  )
}

export function Card({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx('rounded-xl border border-border bg-card p-4', className)}>
      {children}
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}

const control = 'min-h-11 w-full rounded-lg border border-input bg-background px-3 text-foreground placeholder:text-muted-foreground'

export function Input(p: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(control, p.className)} />
}

export function Select(p: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(control, p.className)} />
}

/** A pill the user taps to choose: one of several, or several of several. */
export function Chip({ on, children, onClick }: { on?: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx('min-h-11 rounded-4xl border px-4 text-sm font-medium', on ? 'border-foreground bg-foreground text-background' : 'border-input bg-background')}
    >
      {children}
    </button>
  )
}

/** Pick one of a few short options: a quiet track with the chosen option raised. Never the primary colour, which is for the screen's one main action. */
export function Segmented<T extends string>({ label, value, options, onChange, className }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('flex min-h-11 gap-1 rounded-lg bg-foreground/10 p-1', className)}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === value}
          onClick={() => onChange(v)}
          className={cx('flex-1 rounded-md px-2 text-sm font-medium', v === value ? 'bg-background shadow-sm' : 'text-foreground/70')}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export function GroupLabel({ children }: { children: ReactNode }) {
  return <h2 className="px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">{children}</h2>
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  ) : null
}

/** A bottom sheet on the native dialog element, so focus and Escape work without a library. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-2xl border-t border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/40 sm:mx-auto sm:mb-auto sm:max-w-md sm:rounded-2xl sm:border"
    >
      <div className="flex max-h-[92dvh] flex-col gap-4 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg leading-snug font-semibold">{title}</h2>
          <Button variant="ghost" className="-mr-2 px-2" aria-label={t('common.close')} onClick={onClose}>
            <X size={20} />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export { cx }
