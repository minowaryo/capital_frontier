import type { CSSProperties } from 'react'

// Display helpers. Currency unit is "万Cr" (docs/rules.md §2).

export function cr(n: number): string {
  return `${n.toLocaleString('ja-JP')} 万Cr`
}

/** Typographic minus for display (ui-guidelines §4 Delta). */
const minus = (s: string) => s.replace(/^-/, '−')

export function signedCr(n: number): string {
  return minus(`${n > 0 ? '+' : ''}${n.toLocaleString('ja-JP')} 万Cr`)
}

export function num(n: number): string {
  return n.toLocaleString('ja-JP')
}

export function pctChange(before: number, after: number): string {
  if (before === 0) return '—'
  const p = ((after - before) / before) * 100
  return minus(`${p > 0 ? '+' : ''}${p.toFixed(1)}%`)
}

export function pct(rate: number): string {
  return `${(rate * 100).toFixed(0)}%`
}

/** CSS class name suffix for colouring a signed value. */
export function tone(n: number): 'up' | 'down' | 'flat' {
  return n > 0 ? 'up' : n < 0 ? 'down' : 'flat'
}

/** Inline CSS custom property for data-driven sizes (the only allowed inline style). */
export function cssVar(name: `--${string}`, value: string): CSSProperties {
  return { [name]: value } as CSSProperties
}
