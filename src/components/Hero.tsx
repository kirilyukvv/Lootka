import { useEffect, useRef } from 'react'
import lottie, { type AnimationItem } from 'lottie-web/build/player/lottie_light'
import type { Character } from '../lib/types'

export type Moment =
  | 'idle' | 'wave' | 'cheer' | 'run' | 'think' | 'surprise' | 'sad' | 'sleep' | 'heart' | 'shy' | 'proud' | 'rest'
  | 'join-left' | 'join-right'

/** These play once and end in the neutral pose; the hero then goes back to idle. */
const ONCE: Moment[] = ['wave', 'cheer', 'surprise', 'join-left', 'join-right']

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

/** Heroes are never coloured: a white body and a dark line, in both themes. */
const WHITE: Rgb = [1, 1, 1, 1]
const INK: Rgb = [0.12, 0.12, 0.1, 1]

/** Repaint the fills named `tint` and the black line. */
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
export function Hero({ character, moment = 'idle', size = 96 }: { character: Character; moment?: Moment; size?: number }) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = box.current!
    let anim: AnimationItem | undefined
    let stage: HTMLDivElement | undefined
    let cancelled = false
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches

    function play(m: Moment) {
      void load(character, m)
        .then((file) => {
          if (cancelled) return
          const data = structuredClone(file)
          paint(data, WHITE, INK)
          const once = ONCE.includes(m)
          // Each animation gets its own layer: destroying a Lottie empties its container, which would wipe the next one too.
          const layer = el.appendChild(document.createElement('div'))
          layer.className = 'absolute inset-0'
          const next = lottie.loadAnimation({ container: layer, renderer: 'svg', loop: !once && !still, autoplay: !still, animationData: data })
          // Under Reduce Motion show the resting pose: the last frame of a one-shot, the first of a loop.
          if (still) next.goToAndStop(once ? next.totalFrames - 1 : 0, true)
          else if (once) next.addEventListener('complete', () => play('idle'))
          anim?.destroy()
          stage?.remove()
          anim = next
          stage = layer
        })
        .catch(() => {})
    }
    play(moment)
    return () => {
      cancelled = true
      anim?.destroy()
      stage?.remove()
    }
  }, [character, moment])

  return (
    <div aria-hidden className="relative shrink-0 overflow-hidden" style={{ width: size * 0.6, height: size }}>
      <div ref={box} className="absolute top-0" style={{ width: size, height: size, left: -size * 0.2 }} />
    </div>
  )
}

/** The hero size at which `count` heroes, each overlapping its neighbour by `OVERLAP` of the size, fill a 360px phone. */
export const OVERLAP = 0.15
export const rowSize = (count: number, max: number) => Math.min(max, Math.floor(328 / (0.6 * count - OVERLAP * (count - 1))))

/** Head width of each character on the 512 artboard, without hair. Heroes are spaced by it. */
const HEAD: Record<Character, number> = { man: 152, woman: 139, boy: 116, girl: 116, grandpa: 145, grandma: 137 }
export const headWidth = (character: Character, size: number) => (HEAD[character] / 512) * size

/** What the hero says: one short sentence. */
export function Speech({ children }: { children: string }) {
  return <p className="rounded-2xl border border-border bg-card px-4 py-3 text-[0.9375rem] leading-[1.375rem] font-medium">{children}</p>
}
