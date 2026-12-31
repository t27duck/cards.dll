import { describe, expect, it } from 'vitest'
import { createCard, createDeck } from '../../src/engine/deck.js'
import {
  advance,
  callSuit,
  canDraw,
  canPlay,
  createEights,
  draw,
  drawRefusal,
  forceWin,
  legalCards,
  nextRound,
  pending,
  play,
  pointsIn,
  refusal,
  roundPoints,
  takeBack,
  topCard,
  totals,
  wanted,
} from '../../src/engine/eights.js'
import { chooseCard, chooseSuit } from '../../src/engine/eights-players.js'
import { deserializeEights, serializeEights } from '../../src/engine/eights-serialize.js'
import { eights, eightsLayout } from '../../src/games/eights.js'

/** A card from its id, such as `10H`. */
const card = (id) => {
  const rank = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(id.slice(0, -1)) + 1
  return createCard(/** @type {any} */ (rank), id.slice(-1), true)
}
const pile = (text) => text.split(' ').filter(Boolean).map(card)
const ids = (cards) => cards.map((c) => c.id).join(' ')

/**
 * Mid-hand, with the named cards held and played.
 * @param {{ hands?: string[], waste?: string, stock?: string, called?: string|null, turn?: number }} named
 */
function table({ hands = ['2C', '2D', '2S', '2H'], waste = '9H', stock = '3C 4C 5C 6C', called = null, turn = 0 }) {
  return Object.assign(createEights({ gameNumber: 1 }), {
    hands: hands.map(pile),
    waste: pile(waste),
    stock: pile(stock).map((c) => ({ ...c, faceUp: false })),
    called,
    turn,
  })
}

/** Everything the player has to do next, with `choose` picking their cards. */
function takeTurn(state, choose) {
  if (state.phase === 'scored') nextRound(state)
  else if (state.phase === 'choosing') callSuit(state, chooseSuit(state.hands[0], 'S'))
  else if (pending(state)) advance(state)
  else if (canDraw(state)) draw(state)
  else expect(play(state, choose(state).id)).toBe(true)
}

/** Plays a whole game out. @param {(state: any) => void} [check] looked at before each step */
function playOut(gameNumber, choose = (state) => chooseCard(state, 0), check = () => {}) {
  const state = createEights({ gameNumber })
  for (let steps = 0; state.status === 'playing'; steps++) {
    if (steps > 5000) throw new Error(`game ${gameNumber} never ended`)
    check(state)
    takeTurn(state, choose)
  }
  return state
}

describe('the deal', () => {
  it('gives everyone five cards, shows only the player\'s, and never starts on an eight', () => {
    for (let game = 1; game <= 100; game++) {
      const state = createEights({ gameNumber: game })
      expect(state.hands.map((hand) => hand.length)).toEqual([5, 5, 5, 5])
      expect(state.hands.map((hand) => hand.every((c) => c.faceUp))).toEqual([true, false, false, false])
      expect(state.waste).toHaveLength(1)
      expect(topCard(state).rank).not.toBe(8)
      expect(new Set(eights.allCards(state).map((c) => c.id)).size).toBe(52)
    }
  })
})

describe('what may be played', () => {
  it('matches the suit or the rank, or is an eight', () => {
    const state = table({ hands: ['3H 9C 8S 4D', '2D', '2S', '2C'] })
    expect(ids(legalCards(state, 0))).toBe('3H 9C 8S')
    expect(play(state, '4D')).toBe(false)
    expect(refusal(state, '4D')).toBe('Play a Heart, a 9 or an 8.')
    expect(play(state, '9C')).toBe(true)
    expect(state).toMatchObject({ turn: 1, moves: 1, started: true })
  })

  it('follows the suit called, and not the eight\'s own', () => {
    const state = table({ hands: ['3H 4D 8S', '2D', '2S', '2C'], waste: '9H 8H', called: 'D' })
    expect(ids(legalCards(state, 0))).toBe('4D 8S')
    expect(wanted(state)).toBe('a Diamond or an 8')
  })

  it('waits for the player\'s turn', () => {
    const state = table({ hands: ['3H', '2D', '2S', '2C'], turn: 2 })
    expect(canPlay(state, '3H')).toBe(false)
    expect(refusal(state, '3H')).toMatch(/turn/)
    expect(drawRefusal(state)).toMatch(/turn/)
  })
})

describe('an eight', () => {
  it('waits for a suit, then moves on', () => {
    const state = table({ hands: ['8S 4D', '2D', '2S', '2C'] })
    expect(play(state, '8S')).toBe(true)
    expect(state).toMatchObject({ phase: 'choosing', turn: 0, moves: 0 })
    expect(pending(state)).toBeNull()
    expect(callSuit(state, 'D')).toBe(true)
    expect(state).toMatchObject({ phase: 'playing', turn: 1, called: 'D', moves: 1 })
  })

  it('can be taken back, with the suit called before it still to follow', () => {
    const state = table({ hands: ['8S 4D', '2D', '2S', '2C'], waste: '9H 8H', called: 'C' })
    const before = JSON.stringify(state)
    play(state, '8S')
    expect(takeBack(state)).toBe(true)
    expect(ids(state.hands[0])).toBe('4D 8S')
    expect({ ...state, hands: 0 }).toEqual({ ...JSON.parse(before), hands: 0 })
  })

  it('played last ends the hand without asking', () => {
    const state = table({ hands: ['8S', '2D', '2S', '2C'] })
    play(state, '8S')
    expect(state.phase).toBe('over')
  })
})

describe('drawing', () => {
  it('is only for a player with nothing to play', () => {
    const state = table({ hands: ['3H', '2D', '2S', '2C'] })
    expect(draw(state)).toBe(false)
    expect(drawRefusal(state)).toMatch(/nothing to play/)
  })

  it('stops at three, and then the player passes', () => {
    const state = table({ hands: ['2C', '2D', '2S', '2H'], stock: '7S 3C 4C 5C' })
    for (let i = 0; i < 3; i++) {
      expect(pending(state)).toBeNull()
      expect(draw(state)).toBe(true)
    }
    expect(draw(state)).toBe(false)
    expect(pending(state)).toBe('pass')
    expect(advance(state)).toEqual({ seat: 0, did: 'pass' })
    expect(state).toMatchObject({ turn: 1, drawn: [] })
    expect(ids(state.stock)).toBe('7S')
  })

  it('shuffles the discards when the stock is gone, all but the top one', () => {
    const state = table({ hands: ['2C', '2D', '2S', '2H'], stock: '', waste: '3C 4C 5C 9H' })
    expect(draw(state)).toBe(true)
    expect(ids(state.waste)).toBe('9H')
    expect(state.stock).toHaveLength(2)
    expect(state.stock.every((c) => !c.faceUp)).toBe(true)
  })

  it('ends the hand when nobody can play and there is nothing to draw', () => {
    const state = table({ hands: ['2C', '3D', '4S', '7C'], stock: '' })
    expect(pending(state)).toBe('pass')
    advance(state)
    expect(state.phase).toBe('over')
    advance(state)
    expect(state.sheet).toEqual([[1 + 2 + 5, 0, 0, 0]])
    // With somebody still able to play, it only passes the turn.
    const live = table({ hands: ['2C', '3D', '4H', '7C'], stock: '' })
    advance(live)
    expect(live).toMatchObject({ phase: 'playing', turn: 1 })
  })
})

describe('scoring', () => {
  it('counts 50 for an eight, 10 for a court card and the number on the rest', () => {
    expect(pointsIn(pile('8S'))).toBe(50)
    expect(pointsIn(pile('JS QH KD 10C'))).toBe(40)
    expect(pointsIn(pile('AS 2H 9D'))).toBe(12)
    expect(roundPoints([pile('8S'), [], pile('KD'), pile('AS')])).toEqual([0, 61, 0, 0])
  })

  it('ends the game at 200, the highest score winning', () => {
    const finish = (sheet) => {
      const state = Object.assign(createEights({ gameNumber: 1 }), { phase: 'scored', sheet })
      nextRound(state)
      return state.status
    }
    expect(finish([[199, 0, 0, 0]])).toBe('playing')
    expect(finish([[200, 0, 0, 0]])).toBe('won')
    expect(finish([[200, 200, 0, 0]])).toBe('won')
    expect(finish([[150, 0, 201, 0]])).toBe('lost')
  })
})

describe('the computer players', () => {
  const other = ['2S 3S 4S', '5S 6S 7S', '2C 3C 4C']

  it('keep an eight until somebody is nearly out', () => {
    expect(chooseCard(table({ hands: [other[0], '8S 3H', other[1], other[2]], turn: 1 }), 1).id).toBe('3H')
    expect(chooseCard(table({ hands: ['2S', '8S 3H', other[1], other[2]], turn: 1 }), 1).id).toBe('8S')
  })

  it('call the suit they hold most of', () => {
    expect(chooseSuit(pile('2C 3C KD 8H'), 'S')).toBe('C')
    expect(chooseSuit(pile('2C KD'), 'S')).toBe('D')
    expect(chooseSuit(pile('8H'), 'S')).toBe('S')
  })

  it('never look at the other hands or the stock', () => {
    playOut(3, undefined, (state) => {
      if (pending(state) !== 'play') return
      const seat = state.turn
      const others = [0, 1, 2, 3].filter((each) => each !== seat)
      // Everything unseen, dealt out differently.
      const cards = [...others.flatMap((each) => state.hands[each]), ...state.stock].reverse()
      const shuffled = { ...state, hands: [...state.hands] }
      for (const each of others) shuffled.hands[each] = cards.splice(0, state.hands[each].length)
      shuffled.stock = cards
      expect(chooseCard(shuffled, seat).id).toBe(chooseCard(state, seat).id)
    })
  })

  it('do better than somebody playing any card at all', () => {
    let careless = 0
    let everyone = 0
    for (let game = 1; game <= 100; game++) {
      const scores = totals(playOut(game, (state) => legalCards(state, 0)[(state.moves * 7) % legalCards(state, 0).length]))
      careless += scores[0]
      everyone += scores.reduce((sum, score) => sum + score, 0)
    }
    expect(careless / everyone).toBeLessThan(0.24)
  })
})

it('plays whole games out by the rules, and the same way every time', () => {
  const won = new Set()
  let shuffled = 0
  for (let game = 1; game <= 60; game++) {
    const state = playOut(game, undefined, (now) => (shuffled = Math.max(shuffled, now.shuffles)))
    expect(new Set(eights.allCards(state).map((c) => c.id)).size).toBe(52)
    won.add(state.status)
  }
  expect([...won].sort()).toEqual(['lost', 'won'])
  expect(shuffled).toBeGreaterThan(0)
  expect(playOut(9).sheet).toEqual(playOut(9).sheet)
})

it('can be saved and picked up again at any point in a game', () => {
  for (const game of [1, 2]) {
    playOut(game, undefined, (now) => {
      expect(deserializeEights(JSON.parse(JSON.stringify(serializeEights(now))))).toEqual(now)
    })
  }
})

it('rejects a save that does not add up', () => {
  const good = () => JSON.parse(JSON.stringify(serializeEights(createEights({ gameNumber: 5 }))))
  expect(deserializeEights(good())).not.toBeNull()
  expect(deserializeEights(null)).toBeNull()
  expect(deserializeEights({ ...good(), game: 'hearts' })).toBeNull()
  expect(deserializeEights({ ...good(), version: 99 })).toBeNull()
  expect(deserializeEights({ ...good(), turn: 4 })).toBeNull()
  expect(deserializeEights({ ...good(), called: 'X' })).toBeNull()
  expect(deserializeEights({ ...good(), called: 'H' })).toBeNull()
  expect(deserializeEights({ ...good(), phase: 'choosing' })).toBeNull()
  expect(deserializeEights({ ...good(), drawn: ['nonsense'] })).toBeNull()
  expect(deserializeEights({ ...good(), stock: good().stock.slice(1) })).toBeNull()
})

describe('the board', () => {
  const sizes = [[1280, 640], [412, 700], [360, 560], [840, 300], [600, 500], [2560, 1300]]
  const pack = createDeck()
  /** With hands of the given sizes. */
  const holding = (...counts) => {
    const cards = [...pack]
    const hands = counts.map((count) => cards.splice(0, count))
    return Object.assign(createEights({ gameNumber: 1 }), { hands, waste: cards.splice(0, 1), stock: cards })
  }

  it.each(sizes)('keeps every card in sight at %i by %i, however long the hands', (width, height) => {
    for (const counts of [[5, 5, 5, 5], [15, 5, 5, 5], [24, 8, 8, 8], [5, 14, 14, 14], [30, 5, 5, 5]]) {
      const state = holding(...counts)
      const layout = eightsLayout(width, height, state)
      const offsets = (id) => eights.cardOffsets(layout, id, eights.getPile(state, id), state)
      const places = ['stock', 'waste', 'o1', 'o3', ...state.hands[0].map((_, index) => `t${index}`)]
      for (const id of places) {
        for (const offset of offsets(id)) {
          const x = layout.piles[id].x + offset.x
          const y = layout.piles[id].y + offset.y
          expect(x, id).toBeGreaterThanOrEqual(0)
          expect(y, id).toBeGreaterThanOrEqual(0)
          expect(x + layout.cardW, id).toBeLessThanOrEqual(width + 0.01)
          expect(y + layout.cardH, id).toBeLessThanOrEqual(height + 0.01)
        }
      }
      // The middle stays clear of the hand, with the raise of a card just drawn.
      const handTop = Math.min(...state.hands[0].map((_, index) => layout.piles[`t${index}`].y))
      expect(layout.piles.stock.y + layout.cardH).toBeLessThan(handTop - layout.cardH * 0.18)
    }
  })

  it.each(sizes)('keeps the names, the stock and the discards still at %i by %i as hands change', (width, height) => {
    const still = (...counts) => {
      const { labels, piles } = eightsLayout(width, height, holding(...counts))
      const others = (labels ?? []).slice(1, 4).map(({ x, y }) => ({ x, y }))
      return { others, stock: piles.stock, waste: piles.waste }
    }
    const dealt = still(5, 5, 5, 5)
    for (const counts of [[5, 1, 1, 1], [1, 12, 3, 7], [24, 2, 9, 14]]) expect(still(...counts)).toEqual(dealt)
  })

  it.each(sizes)('never resizes the cards at %i by %i, and leaves enough of each to tap', (width, height) => {
    const few = eightsLayout(width, height, holding(5, 5, 5, 5))
    const state = holding(24, 5, 5, 5)
    const many = eightsLayout(width, height, state)
    expect(many.cardW).toBe(few.cardW)
    for (let index = 1; index < 24; index++) {
      const before = many.piles[`t${index - 1}`]
      const here = many.piles[`t${index}`]
      if (here.y === before.y) expect(here.x - before.x).toBeGreaterThanOrEqual(many.cardW * 0.2)
    }
  })
})

it('forces a win without counting it', () => {
  const state = createEights({ gameNumber: 9 })
  forceWin(state)
  expect(state).toMatchObject({ status: 'won', started: false })
  expect(eights.cascadeCards(state)).toHaveLength(52)
  expect(deserializeEights(JSON.parse(JSON.stringify(serializeEights(state))))).toEqual(state)
})
