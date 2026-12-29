import { describe, expect, it } from 'vitest'
import { createCard } from '../../src/engine/deck.js'
import {
  FOUNDATION_SUITS,
  TABLEAU_IDS,
  canMove,
  canRedeal,
  canTake,
  createCruel,
  forceWin,
  isStuck,
  move,
  moveRefusal,
  redeal,
  redealRefusal,
  sendHome,
  undo,
} from '../../src/engine/cruel.js'
import { deserializeCruel, serializeCruel } from '../../src/engine/cruel-serialize.js'
import { cruel, cruelLayout } from '../../src/games/cruel.js'

/** A card from its id, such as `10H`. */
const card = (id) => {
  const rank = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(id.slice(0, -1)) + 1
  return createCard(/** @type {any} */ (rank), id.slice(-1), true)
}
const pile = (text) => text.split(' ').filter(Boolean).map(card)
const ids = (cards) => cards.map((c) => c.id).join(' ')

/** A table with only the named stacks on it, over foundations holding `homes` cards each. */
function table(stacks, homes = [1, 1, 1, 1]) {
  const state = createCruel({ gameNumber: 1 })
  state.tableau = TABLEAU_IDS.map((_, i) => pile(stacks[i] ?? ''))
  state.foundations = FOUNDATION_SUITS.map((suit, i) =>
    Array.from({ length: homes[i] }, (_, at) => createCard(/** @type {any} */ (at + 1), suit, true)),
  )
  return state
}

const snapshot = (state) => JSON.stringify([state.foundations, state.tableau, state.status, state.score])

/** Plays a game on: any move there is, the foundations first, and a re-deal when there is none. */
function playOn(state) {
  if (TABLEAU_IDS.some((id) => sendHome(state, id))) return true
  if (TABLEAU_IDS.some((from) => TABLEAU_IDS.some((to) => move(state, from, to)))) return true
  return redeal(state)
}

describe('the deal', () => {
  it('starts the foundations with the Aces and lays the rest out in fours', () => {
    const state = createCruel({ gameNumber: 7 })
    expect(state.foundations.map(ids)).toEqual(['AC', 'AD', 'AH', 'AS'])
    expect(state.tableau.map((stack) => stack.length)).toEqual(Array(12).fill(4))
    expect(new Set(cruel.allCards(state).map((c) => c.id)).size).toBe(52)
    expect(cruel.allCards(state).every((c) => c.faceUp)).toBe(true)
    expect(state.score).toBe(48)
  })

  it('is the same for the same number', () => {
    expect(snapshot(createCruel({ gameNumber: 42 }))).toBe(snapshot(createCruel({ gameNumber: 42 })))
    expect(snapshot(createCruel({ gameNumber: 42 }))).not.toBe(snapshot(createCruel({ gameNumber: 43 })))
  })
})

describe('moving', () => {
  it('builds stacks down in suit', () => {
    const state = table(['10H', 'JH', 'JD', '9H'])
    expect(canMove(state, 't0', 't1')).toBe(true)
    expect(canMove(state, 't0', 't2')).toBe(false)
    expect(canMove(state, 't0', 't3')).toBe(false)
  })

  it('builds foundations up in suit, and scores the cards left', () => {
    const state = table(['5H 2S', '2H'])
    expect(canMove(state, 't0', 'f2')).toBe(false)
    expect(move(state, 't0', 'f3')).toBe(true)
    expect(state.score).toBe(2)
    expect(canTake(state, 'f3')).toBe(false)
  })

  it('moves one card at a time, and nothing to an empty stack', () => {
    const state = table(['KH', '10H 9H', 'JH'])
    expect(canTake(state, 't1', 2)).toBe(false)
    expect(canMove(state, 't0', 't5')).toBe(false)
    expect(moveRefusal(state, 't0', 1, 't5')).toMatch(/empty stack/)
    expect(moveRefusal(state, 't0', 1, 't1')).toBeNull()
  })

  it('wins when the stacks are empty, and undo takes that back', () => {
    const state = table(['KS'], [13, 13, 13, 12])
    expect(sendHome(state, 't0')).toBe(true)
    expect(state.status).toBe('won')
    expect(state.score).toBe(0)
    undo(state)
    expect(state.status).toBe('playing')
    expect(ids(state.tableau[0])).toBe('KS')
  })
})

describe('dealing again', () => {
  it('keeps the cards in order and closes the stacks up into fours', () => {
    const state = table(['KH 9C 4S', '5D 4D 3D', '', '7S 8S 2H JC QC'])
    const before = ids(state.tableau.flat())
    expect(redeal(state)).toBe(true)
    expect(state.tableau.slice(0, 4).map(ids)).toEqual(['KH 9C 4S 5D', '4D 3D 7S 8S', '2H JC QC', ''])
    expect(ids(state.tableau.flat())).toBe(before)
  })

  it('does nothing until a card has moved', () => {
    const state = createCruel({ gameNumber: 3 })
    expect(redeal(state)).toBe(false)
    expect(redealRefusal(state)).toBeTruthy()
    expect(state.started).toBe(false)
  })

  it('does nothing twice running', () => {
    const state = table(['KH 9C 4S', '5D 4D 3D'])
    expect(redealRefusal(state)).toBeNull()
    redeal(state)
    expect(canRedeal(state)).toBe(false)
  })
})

describe('being stuck', () => {
  it('waits until dealing again would not help either', () => {
    const state = table(['KH 9C 4S', '5D 4D 8D'])
    expect(isStuck(state)).toBe(false)
    redeal(state)
    expect(isStuck(state)).toBe(true)
  })

  it('is not stuck with a move left', () => {
    expect(isStuck(table(['KH 9C 4S 2D']))).toBe(false)
  })
})

it('plays many games through, and undoes each to the deal', () => {
  let won = 0
  for (let gameNumber = 1; gameNumber <= 200; gameNumber++) {
    const state = createCruel({ gameNumber })
    const deal = snapshot(state)
    // A game can go round in circles, a card moving after every re-deal, so it is only given so long.
    let steps = 0
    while (steps < 300 && playOn(state)) steps++
    expect(new Set(cruel.allCards(state).map((c) => c.id)).size).toBe(52)
    if (state.status === 'won') won++
    else if (steps < 300) expect(isStuck(state)).toBe(true)
    while (undo(state));
    expect(snapshot(state)).toBe(deal)
  }
  expect(won).toBeGreaterThan(0)
})

describe('saving', () => {
  it('round-trips a game with a re-deal in its history', () => {
    const state = createCruel({ gameNumber: 5, timed: true })
    for (let i = 0; i < 40 && !state.history.some((record) => record.kind === 'redeal'); i++) playOn(state)
    expect(state.history.some((record) => record.kind === 'redeal')).toBe(true)
    const restored = deserializeCruel(JSON.parse(JSON.stringify(serializeCruel(state))))
    expect(restored).toEqual(state)
  })

  it('rejects what does not add up', () => {
    const good = () => JSON.parse(JSON.stringify(serializeCruel(createCruel({ gameNumber: 5 }))))
    expect(deserializeCruel(null)).toBeNull()
    expect(deserializeCruel({ ...good(), game: 'golf' })).toBeNull()
    expect(deserializeCruel({ ...good(), version: 99 })).toBeNull()

    const short = good()
    short.tableau[0].pop()
    expect(deserializeCruel(short)).toBeNull()

    const swapped = good()
    swapped.foundations.reverse()
    expect(deserializeCruel(swapped)).toBeNull()

    expect(deserializeCruel({ ...good(), history: [{ kind: 'redeal', sizes: [4] }] })?.history).toEqual([])
  })
})

it('fits the board at any shape', () => {
  for (const [width, height] of [[1280, 640], [412, 780], [840, 330], [2560, 1300]]) {
    const layout = cruelLayout(width, height)
    for (const { x, y } of Object.values(layout.piles)) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(x + layout.cardW).toBeLessThanOrEqual(width + 0.01)
      expect(y + layout.cardH).toBeLessThanOrEqual(height + 0.01)
    }
  }
})

it('forces a win without counting it', () => {
  const state = createCruel({ gameNumber: 9 })
  forceWin(state)
  expect(state).toMatchObject({ status: 'won', started: false, score: 0 })
  expect(cruel.cascadeCards(state)).toHaveLength(52)
})
