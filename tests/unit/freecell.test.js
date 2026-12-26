import { describe, expect, it } from 'vitest'
import { SUITS, createCard } from '../../src/engine/deck.js'
import {
  TABLEAU_IDS,
  autoPlayStep,
  canAutoPlay,
  canMove,
  canTake,
  cardsLeft,
  createFreeCell,
  forceWin,
  isStuck,
  maxRun,
  moveRefusal,
  move,
  sendAway,
  undo,
} from '../../src/engine/freecell.js'
import { deserializeFreeCell, serializeFreeCell } from '../../src/engine/freecell-serialize.js'
import { freecell } from '../../src/games/freecell.js'

/** A card from its id, such as `10H`. */
const card = (id) => {
  const rank = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(id.slice(0, -1)) + 1
  return createCard(/** @type {any} */ (rank), id.slice(-1), true)
}
const pile = (text) => text.split(' ').filter(Boolean).map(card)
const ids = (cards) => cards.map((c) => c.id).join(' ')

/** A foundation built up to `rank`. */
const home = (suit, rank) =>
  Array.from({ length: rank }, (_, i) => createCard(/** @type {any} */ (i + 1), suit, true))

/**
 * A table with only the named cards on it.
 * @param {{ columns?: string[], cells?: string[], homes?: any[][] }} position
 */
function table({ columns = [], cells = [], homes = [] }) {
  const state = createFreeCell({ gameNumber: 1 })
  state.tableau = TABLEAU_IDS.map((_, i) => pile(columns[i] ?? ''))
  state.cells = [0, 1, 2, 3].map((i) => pile(cells[i] ?? ''))
  state.foundations = [0, 1, 2, 3].map((i) => homes[i] ?? [])
  return state
}

const snapshot = (state) => JSON.stringify([state.cells, state.foundations, state.tableau, state.status])

describe('the deal', () => {
  it('is Windows FreeCell game 1', () => {
    const rows = [
      'JD 2D 9H JC 5D 7H 7C 5H',
      'KD KC 9S 5S AD QC KH 3H',
      '2S KS 9D QD JS AS AH 3C',
      '4C 5C 10S QH 4H AC 4D 7S',
      '3S 10D 4S 10H 8H 2C JH 7D',
      '6D 8S 8D QS 6C 3D 8C 10C',
      '6S 9C 2H 6H',
    ]
    const { tableau } = createFreeCell({ gameNumber: 1 })
    rows.forEach((row, depth) => {
      expect(ids(tableau.map((column) => column[depth]).filter(Boolean))).toBe(row)
    })
  })

  it.each([1, 11982, 1000000])('lays out a whole pack face up for game %i', (gameNumber) => {
    const { tableau } = createFreeCell({ gameNumber })
    expect(tableau.map((column) => column.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6])
    expect(new Set(tableau.flat().map((c) => c.id)).size).toBe(52)
    expect(tableau.flat().every((c) => c.faceUp)).toBe(true)
  })
})

describe('moving', () => {
  it('builds down in alternating colours', () => {
    const state = table({ columns: ['9S', '8H', '8C', '7H'] })
    expect(canMove(state, 't1', 't0')).toBe(true)
    expect(canMove(state, 't2', 't0')).toBe(false)
    expect(canMove(state, 't3', 't0')).toBe(false)
  })

  it('takes any card in an empty column, and one card in a cell', () => {
    const state = table({ columns: ['5H 9S 8H'], cells: ['2C'] })
    expect(canMove(state, 't0', 't1')).toBe(true)
    expect(canMove(state, 't0', 'c1')).toBe(true)
    expect(canMove(state, 't0', 'c0')).toBe(false)
    expect(canMove(state, 't0', 'c1', 2)).toBe(false)
  })

  it('never takes a card back off a foundation', () => {
    const state = table({ columns: ['3S'], homes: [home('H', 2)] })
    expect(canTake(state, 'f0', 1)).toBe(false)
  })

  it('moves only as long a run as the open cells and columns allow', () => {
    const full = ['KC', 'KS', 'QC', 'QS']
    const others = ['KH', 'KD', '2C', '2S', '2H']
    const columns = ['10H', '3D 9S 8H 7S', '4D', ...others]
    expect(maxRun(table({ columns, cells: full }))).toBe(1)

    const tight = table({ columns, cells: full.slice(0, 3) })
    expect(maxRun(tight)).toBe(2)
    expect(canMove(tight, 't1', 't0', 3)).toBe(false)

    const enough = table({ columns, cells: full.slice(0, 2) })
    expect(move(enough, 't1', 't0', 3)).toBe(true)
    expect(ids(enough.tableau[0])).toBe('10H 9S 8H 7S')
  })

  it('doubles for an empty column, except the one being moved to', () => {
    const state = table({
      columns: ['10H', '9S 8H', '4D', 'KH', 'KD', '2C', '2S'],
      cells: ['KC', 'KS', 'QC', 'QS'],
    })
    expect(maxRun(state)).toBe(2)
    expect(canMove(state, 't1', 't0', 2)).toBe(true)
    expect(canMove(state, 't1', 't7', 2)).toBe(false)
  })
})

describe('explaining a refused run', () => {
  it('says how many cards there is room for', () => {
    const state = table({
      columns: ['10H', '9S 8H 7S', '4D', 'KH', 'KD', '2C', '2S', '2H'],
      cells: ['KC', 'KS', 'QC'],
    })
    expect(moveRefusal(state, 't1', 3)).toBe('Only room to move 2 cards at a time, not 3.')
    expect(moveRefusal(state, 't1', 2)).toBeNull()
  })

  it('counts an empty column differently when it is where the run is going', () => {
    const state = table({
      columns: ['10H', '9S 8H', '4D', 'KH', 'KD', '2C', '2S'],
      cells: ['KC', 'KS', 'QC', 'QS'],
    })
    expect(moveRefusal(state, 't1', 2, 't7')).toBe('Only room to move 1 card to an empty column, not 2.')
    expect(moveRefusal(state, 't1', 2, 't0')).toBeNull()
  })

  it('stays quiet when length is not the trouble', () => {
    const state = table({ columns: ['9S 8S', '4D'], cells: ['KC', 'KS', 'QC', 'QS'] })
    expect(moveRefusal(state, 't0', 2)).toBeNull()
    expect(moveRefusal(state, 't0', 1, 't1')).toBeNull()
  })
})

describe('the double-click shortcut', () => {
  it('prefers home, then a free cell', () => {
    const state = table({ columns: ['3H AS', '9C'] })
    expect(sendAway(state, 't0')).toBe(true)
    expect(ids(state.foundations[0])).toBe('AS')
    expect(sendAway(state, 't0')).toBe(true)
    expect(ids(state.cells[0])).toBe('3H')
    expect(sendAway(state, 'c0')).toBe(false)
  })
})

describe('sending spare cards home', () => {
  it('leaves the deal alone until the player has moved', () => {
    const state = table({ columns: ['AS', '9C'] })
    expect(canAutoPlay(state)).toBe(false)
    move(state, 't1', 'c0')
    expect(canAutoPlay(state)).toBe(true)
  })

  it('holds back a card another could still be placed on', () => {
    const held = table({ columns: ['3H', '2S', '9C'], homes: [home('H', 2), home('C', 2), home('S', 1)] })
    held.tableau[1] = pile('2S KD')
    move(held, 't2', 'c0')
    expect(canAutoPlay(held)).toBe(false)

    move(held, 't1', 'c1')
    while (autoPlayStep(held));
    expect(held.foundations.map((p) => p.length)).toEqual([3, 2, 2, 0])
  })

  it('is undone along with the move that allowed it', () => {
    const state = table({ columns: ['2S AS 9C', '2H AH', '5D'] })
    const before = snapshot(state)
    move(state, 't0', 'c0')
    while (autoPlayStep(state));
    expect(cardsLeft(state)).toBe(48)
    expect(state.moves).toBe(1)
    undo(state)
    expect(snapshot(state)).toBe(before)
    expect(undo(state)).toBe(false)
  })

  it('plays a sorted table out to a win, which can be taken back', () => {
    const state = table({ homes: SUITS.map((suit) => home(suit, 11)), columns: ['KS QH', 'KH QS', 'KC QD', 'KD QC'] })
    const before = snapshot(state)
    move(state, 't0', 'c0')
    while (autoPlayStep(state));
    expect(state.status).toBe('won')
    undo(state)
    expect(snapshot(state)).toBe(before)
  })
})

describe('getting stuck', () => {
  const columns = ['KH', 'KD', 'KC', 'KS', 'JH', 'JD', '9H', '9D']

  it('is a full table with nowhere to go', () => {
    expect(isStuck(table({ columns, cells: ['7H', '7D', '5H', '5D'] }))).toBe(true)
  })

  it('is not while a cell or column is open, or a card fits', () => {
    expect(isStuck(table({ columns, cells: ['7H', '7D', '5H'] }))).toBe(false)
    expect(isStuck(table({ columns: columns.slice(1), cells: ['7H', '7D', '5H', '5D'] }))).toBe(false)
    expect(isStuck(table({ columns, cells: ['7H', '7D', '5H', '8S'] }))).toBe(false)
    expect(isStuck(table({ columns, cells: ['7H', '7D', '5H', 'AS'] }))).toBe(false)
  })
})

describe('saving', () => {
  it('round-trips a game in progress, undo and all', () => {
    const state = createFreeCell({ gameNumber: 1, timed: true })
    sendAway(state, 't0')
    sendAway(state, 't1')
    while (autoPlayStep(state));
    const loaded = deserializeFreeCell(JSON.parse(JSON.stringify(serializeFreeCell(state))))
    expect(loaded).toEqual(state)
  })

  it('knows a won game', () => {
    const state = createFreeCell({ gameNumber: 1 })
    forceWin(state)
    expect(deserializeFreeCell(serializeFreeCell(state))).toEqual(state)
  })

  it('refuses what does not add up', () => {
    const good = () => JSON.parse(JSON.stringify(serializeFreeCell(createFreeCell({ gameNumber: 1 }))))
    expect(deserializeFreeCell(null)).toBeNull()
    expect(deserializeFreeCell({ ...good(), game: 'golf' })).toBeNull()

    const missing = good()
    missing.tableau[0].pop()
    expect(deserializeFreeCell(missing)).toBeNull()

    const crowded = good()
    crowded.cells[0] = crowded.tableau[0].splice(0, 2)
    expect(deserializeFreeCell(crowded)).toBeNull()

    const unsorted = good()
    unsorted.foundations[0] = [unsorted.tableau[0].pop()]
    expect(deserializeFreeCell(unsorted)).toBeNull()

    expect(deserializeFreeCell({ ...good(), history: [{ from: 'x' }] })?.history).toEqual([])
  })
})

describe('the layout', () => {
  it.each([
    [1280, 650],
    [390, 760],
    [760, 340],
  ])('shows covered suits and fits the longest column at %i x %i', (width, height) => {
    const state = createFreeCell({ gameNumber: 1 })
    const dealt = freecell.computeLayout(width, height, state)
    expect(dealt.fanUp).toBeGreaterThan(dealt.cardH * 0.199)

    /** @param {number} count */
    const withColumn = (count) => {
      state.tableau[0] = Array.from({ length: count }, () => card('KS'))
      return freecell.computeLayout(width, height, state)
    }
    expect(withColumn(12)).toEqual(dealt)

    // The longest there can be: seven dealt, the last a King, and the twelve below it.
    const layout = withColumn(19)
    expect(layout.piles).toEqual(dealt.piles)
    expect(layout.fanUp).toBe(dealt.fanUp)
    const offsets = freecell.cardOffsets(layout, 't0', state.tableau[0], state)
    expect(layout.piles.t0.y + offsets[18].y + layout.cardH).toBeLessThanOrEqual(height + 0.5)
    expect(layout.piles.f0.x - layout.piles.c3.x).toBeGreaterThan(layout.cardW * 1.3)
  })
})
