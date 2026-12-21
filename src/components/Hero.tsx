import { useEffect, useRef } from 'react'
import lottie, { type AnimationItem } from 'lottie-web/build/player/lottie_light'
import type { Character, MemberColor } from '../lib/types'

export type Moment =
  | 'idle' | 'wave' | 'cheer' | 'run' | 'think' | 'surprise' | 'sad' | 'sleep' | 'heart' | 'shy' | 'proud' | 'rest'
  | 'join-left' | 'join-right'

/** These play once and end in the neutral pose; the hero then goes back to idle. */
const ONCE: Moment[] = ['cheer', 'surprise', 'join-left', 'join-right']

const files = new Map<string, Promise<unknown>>()
function load(character: Character, moment: Moment): Promise<unknown> {
  const url = `${import.meta.env.BASE_URL}heroes/${character}/${character}-${moment}.json`
  let file = files.get(url)
  if (!file) {
    file = fetch(url).then((r) => {
      if (!r.ok) throw new Error(url)
      return r.json()
    })
    files.set(url, file)
    file.catch(() => files.delete(url))
  }
  return file
}

type Rgb = [number, number, number, number]

/** A CSS colour (any syntax, including oklch) as the 0–1 RGB that Lottie wants. */
function rgb(cssColor: string): Rgb {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = cssColor
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255, 1]
}

/** Fill the body with the member's colour and draw the black line in the theme's ink. */
function paint(node: unknown, tint: Rgb, ink: Rgb) {
  if (Array.isArray(node)) return node.forEach((n) => paint(n, tint, ink))
  if (!node || typeof node !== 'object') return
  const shape = node as { ty?: string; nm?: string; c?: { k: unknown } }
  if ((shape.ty === 'fl' || shape.ty === 'st') && shape.c && Array.isArray(shape.c.k)) {
    const k = shape.c.k as number[]
    if (shape.nm === 'tint') shape.c.k = tint
    else if (k[0] === 0 && k[1] === 0 && k[2] === 0) shape.c.k = ink
  }
  Object.values(node).forEach((v) => paint(v, tint, ink))
}

/**
 * A family member's hero. Each file is a 512 × 512 Lottie with the character in the middle 60%,
 * so the box is 0.6 wide and the artboard is centred inside it.
 * Decorative: the member's name is always written next to it.
 */
export function Hero({ character, color, moment = 'idle', size = 96, white }: { character: Character; color: MemberColor; moment?: Moment; size?: number; white?: boolean }) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = box.current!
    let anim: AnimationItem | undefined
    let cancelled = false
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const dark = matchMedia('(prefers-color-scheme: dark)')

    function play(m: Moment) {
      void load(character, m)
        .then((file) => {
          if (cancelled) return
          const data = structuredClone(file)
          const style = getComputedStyle(el)
          // A white hero stands on a coloured stage, so its line stays dark in both themes.
          if (white) paint(data, [1, 1, 1, 1], rgb('#1f1f1a'))
          else paint(data, rgb(style.getPropertyValue(`--member-${color}`)), rgb(style.getPropertyValue('--foreground')))
          const once = ONCE.includes(m)
          const next = lottie.loadAnimation({ container: el, renderer: 'svg', loop: !once && !still, autoplay: !still, animationData: data })
          // Under Reduce Motion show the resting pose: the last frame of a one-shot, the first of a loop.
          if (still) next.goToAndStop(once ? next.totalFrames - 1 : 0, true)
          else if (once) next.addEventListener('complete', () => play('idle'))
          anim?.destroy()
          anim = next
        })
        .catch(() => {})
    }
    const repaint = () => play(moment)
    play(moment)
    dark.addEventListener('change', repaint)
    return () => {
      cancelled = true
      dark.removeEventListener('change', repaint)
      anim?.destroy()
    }
  }, [character, color, moment, white])

  return (
    <div aria-hidden className="relative shrink-0 overflow-hidden" style={{ width: size * 0.6, height: size }}>
      <div ref={box} className="absolute top-0" style={{ width: size, height: size, left: -size * 0.2 }} />
    </div>
  )
}

/** What the hero says: one short sentence. */
export function Speech({ children }: { children: string }) {
  return <p className="rounded-2xl border border-border bg-card px-4 py-3 text-[0.9375rem] leading-[1.375rem] font-medium">{children}</p>
}
