import { describe, expect, it } from 'vitest'
import { golfLayout } from '../../src/games/golf.js'
import { pyramidLayout } from '../../src/games/pyramid.js'
import { tripeaksLayout } from '../../src/games/tripeaks.js'

/** The step between the first two rows, and the bottom of the lowest card, in card heights. */
const GAMES = [
  { name: 'Pyramid', layout: (w, h) => pyramidLayout(w, h, 3), least: 0.42 },
  { name: 'TriPeaks', layout: tripeaksLayout, least: 0.43 },
]

const stepOf = (layout) => {
  const rows = [...new Set(Object.values(layout.piles).map(({ y }) => y))].sort((a, b) => a - b)
  return (rows[1] - rows[0]) / layout.cardH
}

describe.each(GAMES)('$name rows', ({ layout, least }) => {
  it('open up on a phone held upright, still overlapping', () => {
    const step = stepOf(layout(411, 720))
    expect(step).toBeGreaterThan(0.8)
    expect(step).toBeLessThan(1)
  })

  it('stay as tight as Windows had them where height is short', () => {
    expect(stepOf(layout(870, 337))).toBeCloseTo(least)
  })

  it.each([[411, 720], [411, 400], [870, 337], [1280, 650], [600, 620]])('fit a %i by %i board', (w, h) => {
    const at = layout(w, h)
    for (const { y } of Object.values(at.piles)) expect(y + at.cardH).toBeLessThanOrEqual(h)
  })
})

describe('Golf columns', () => {
  it('open up only where there is height to spare', () => {
    const tall = golfLayout(411, 719)
    expect(tall.fanUp / tall.cardH).toBeCloseTo(0.35)
    const short = golfLayout(870, 337)
    expect(short.fanUp / short.cardH).toBeCloseTo(0.19)
  })
})
