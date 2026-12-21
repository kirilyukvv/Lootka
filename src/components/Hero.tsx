import type { Character, MemberColor } from '../lib/types'

const SMALL: Character[] = ['boy', 'girl']

/**
 * Placeholder for a family member's hero: a plain figure in the member's colour.
 * Decorative: the member's name is always written next to it.
 * The real characters arrive as Lottie files named [character]-[moment].json; this
 * component is the one place to swap them in.
 */
export function Hero({ character, color, size = 72 }: { character: Character; color: MemberColor; size?: number }) {
  const s = SMALL.includes(character) ? size * 0.78 : size
  return (
    <svg width={s} height={s} viewBox="0 0 96 96" aria-hidden className="shrink-0">
      <g fill={`var(--member-${color})`} stroke="var(--foreground)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M30 90c-2-22 4-36 18-36s20 14 18 36z" />
        <circle cx="48" cy="34" r="22" />
      </g>
    </svg>
  )
}

/** What the hero says: one short sentence. */
export function Speech({ children }: { children: string }) {
  return <p className="rounded-2xl border border-border bg-card px-4 py-3 text-[0.9375rem] leading-[1.375rem] font-medium">{children}</p>
}
