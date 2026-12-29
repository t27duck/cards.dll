import { describe, expect, it } from 'vitest'
import { createCard, createDeck } from '../../src/engine/deck.js'
import {
  accept,
  advance,
  canPlay,
  createHearts,
  forceWin,
  legalCards,
  nextRound,
  pass,
  passOffset,
  pending,
  play,
  refusal,
  roundPoints,
  toggleMark,
  totals,
  trickWinner,
} from '../../src/engine/hearts.js'
import { chooseCard, choosePass } from '../../src/engine/hearts-players.js'
import { deserializeHearts, serializeHearts } from '../../src/engine/hearts-serialize.js'
import { hearts, heartsLayout } from '../../src/games/hearts.js'

/** A card from its id, such as `10H`. */
const card = (id) => {
  const rank = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(id.slice(0, -1)) + 1
  return createCard(/** @type {any} */ (rank), id.slice(-1), true)
}
const pile = (text) => text.split(' ').filter(Boolean).map(card)
const ids = (cards) => cards.map((c) => c.id).join(' ')

/** Mid-hand, past the first trick, with the named cards held and played. */
function table({ hands = ['', '', '', ''], trick = ['', '', '', ''], taken = ['2C', '', '', ''], leader = 0, turn = 0, broken = false }) {
  const state = createHearts({ gameNumber: 1 })
  return Object.assign(state, {
    phase: 'playing',
    hands: hands.map(pile),
    trick: trick.map(pile),
    taken: taken.map(pile),
    leader,
    turn,
    broken,
    marked: [],
  })
}

/** Everything the player has to do next, with `choose` picking their cards. */
function takeTurn(state, choose) {
  if (state.phase === 'passing') {
    for (const { id } of choosePass(state.hands[0])) toggleMark(state, id)
    pass(state)
  } else if (state.phase === 'received') accept(state)
  else if (state.phase === 'scored') nextRound(state)
  else if (pending(state)) advance(state)
  else expect(play(state, choose(state).id)).toBe(true)
}

/** Plays a whole game out. @param {(state: any) => void} [check] looked at before each step */
function playOut(gameNumber, choose = (state) => chooseCard(state, 0), check = () => {}) {
  const state = createHearts({ gameNumber })
  for (let steps = 0; state.status === 'playing'; steps++) {
    if (steps > 5000) throw new Error(`game ${gameNumber} never ended`)
    check(state)
    takeTurn(state, choose)
  }
  return state
}

describe('the deal', () => {
  it('gives everyone 13 cards, and sorts and shows only the player\'s', () => {
    const state = createHearts({ gameNumber: 5 })
    expect(state.hands.map((hand) => hand.length)).toEqual([13, 13, 13, 13])
    expect(state.hands.map((hand) => hand.every((c) => c.faceUp))).toEqual([true, false, false, false])
    const suits = state.hands[0].map((c) => 'CDSH'.indexOf(c.suit))
    expect(suits).toEqual([...suits].sort())
  })
})

describe('passing', () => {
  it('goes left, right, across, then not at all', () => {
    expect([0, 1, 2, 3, 4].map((round) => passOffset({ round }))).toEqual([1, 3, 2, 0, 1])
  })

  it('takes exactly three cards, and says so', () => {
    const state = createHearts({ gameNumber: 5 })
    const held = state.hands[0].map((c) => c.id)
    expect(pass(state)).toBe(false)
    for (const id of held.slice(0, 3)) expect(toggleMark(state, id)).toBe(true)
    expect(toggleMark(state, held[3])).toBe(false)
    expect(refusal(state, held[3])).toMatch(/three/)
    toggleMark(state, held[0])
    expect(state.marked).toEqual(held.slice(1, 3))
  })

  it.each([[0, 1, 3], [1, 3, 1], [2, 2, 2]])('in round %i goes to seat %i and comes from seat %i', (round, to, from) => {
    const state = createHearts({ gameNumber: 5 })
    state.round = round
    const given = state.hands[0].slice(0, 3)
    const due = choosePass(state.hands[from]).map((c) => c.id)
    for (const { id } of given) toggleMark(state, id)
    expect(pass(state)).toBe(true)
    for (const c of given) expect(state.hands[to]).toContain(c)
    expect(given.every((c) => !c.faceUp)).toBe(true)
    expect([...state.marked].sort()).toEqual(due.sort())
    expect(state.hands.map((hand) => hand.length)).toEqual([13, 13, 13, 13])
    accept(state)
    expect(state.hands[state.turn].some((c) => c.id === '2C')).toBe(true)
  })
})

describe('what may be played', () => {
  it('is the 2 of Clubs to begin with', () => {
    const state = table({ hands: ['2C 3C 4D', '', '', ''], taken: ['', '', '', ''] })
    expect(ids(legalCards(state, 0))).toBe('2C')
    expect(refusal(state, '3C')).toMatch(/2 of Clubs/)
  })

  it('follows suit', () => {
    const state = table({ hands: ['3C 4D KD', '', '', ''], trick: ['', '', '', '9D'], leader: 3 })
    expect(ids(legalCards(state, 0))).toBe('4D KD')
    expect(refusal(state, '3C')).toBe('You must follow suit. Play a Diamond.')
    expect(play(state, '3C')).toBe(false)
  })

  it('keeps points off the first trick, unless there is nothing else', () => {
    const first = { trick: ['', '', '', '2C'], taken: ['', '', '', ''], leader: 3 }
    expect(ids(legalCards(table({ ...first, hands: ['4D QS 5H', '', '', ''] }), 0))).toBe('4D')
    expect(ids(legalCards(table({ ...first, hands: ['QS 5H', '', '', ''] }), 0))).toBe('QS 5H')
  })

  it('keeps Hearts from being led until one has been played, unless there is nothing else', () => {
    expect(ids(legalCards(table({ hands: ['4D 5H', '', '', ''] }), 0))).toBe('4D')
    expect(ids(legalCards(table({ hands: ['4D 5H', '', '', ''], broken: true }), 0))).toBe('4D 5H')
    expect(ids(legalCards(table({ hands: ['5H 6H', '', '', ''] }), 0))).toBe('5H 6H')
  })

  it('waits for the player\'s turn', () => {
    const state = table({ hands: ['4D', '5D', '6D', '7D'], turn: 2, leader: 2 })
    expect(canPlay(state, '4D')).toBe(false)
    expect(refusal(state, '4D')).toMatch(/turn/)
  })
})

describe('tricks and points', () => {
  it('go to the highest card of the suit led, Aces high', () => {
    expect(trickWinner(table({ trick: ['KD', 'AD', 'AH', '2D'] }))).toBe(1)
    expect(trickWinner(table({ trick: ['2D', 'AS', 'KH', 'KC'] }))).toBe(0)
  })

  it('count Hearts and the Queen of Spades, and shoot the moon', () => {
    const suit = ids(createDeck().filter((c) => c.suit === 'H'))
    expect(roundPoints([pile('2H 3H KS'), pile('QS'), [], []])).toEqual([2, 13, 0, 0])
    expect(roundPoints([[], pile(`${suit} QS`), [], []])).toEqual([26, 0, 26, 26])
    expect(roundPoints([[], pile(suit), pile('QS'), []])).toEqual([0, 13, 13, 0])
  })

  it('end the game at 100, the lowest score winning', () => {
    const finish = (sheet) => {
      const state = Object.assign(createHearts({ gameNumber: 1 }), { phase: 'scored', sheet })
      nextRound(state)
      return state.status
    }
    expect(finish([[10, 99, 20, 30]])).toBe('playing')
    expect(finish([[10, 100, 20, 30]])).toBe('won')
    expect(finish([[10, 100, 10, 30]])).toBe('won')
    expect(finish([[20, 100, 10, 30]])).toBe('lost')
  })
})

describe('the computer players', () => {
  it('pass the high Spades when they are short of cover', () => {
    expect(ids(choosePass(pile('2S QS KS AS 3C 4C 5C 6C 2D 3D 4D 5D 2H')))).toBe('QS KS AS')
    expect(ids(choosePass(pile('2S 3S 4S 5S QS 3C 4C AC 2D 3D 4D 5D 2H')))).not.toContain('QS')
  })

  it('throw the Queen of Spades on somebody else\'s trick', () => {
    const out = table({ hands: ['', 'QS KH 3H', '', ''], trick: ['9D', '', '', ''], turn: 1 })
    expect(chooseCard(out, 1).id).toBe('QS')
    const under = table({ hands: ['', 'QS 3S', '', ''], trick: ['KS', '', '', ''], turn: 1 })
    expect(chooseCard(under, 1).id).toBe('QS')
  })

  it('take a point to stop somebody shooting the moon', () => {
    const state = table({ hands: ['', '3H AH', '', ''], trick: ['KH', '', '', ''], taken: ['QS 4H 5H', '', '', ''], turn: 1, broken: true })
    expect(chooseCard(state, 1).id).toBe('AH')
  })

  it('never look at the other hands', () => {
    playOut(3, undefined, (state) => {
      if (pending(state) !== 'play') return
      const seat = state.turn
      const others = [0, 1, 2, 3].filter((other) => other !== seat)
      // Everything the others hold, dealt out among them differently.
      const cards = others.flatMap((other) => state.hands[other]).reverse()
      const shuffled = { ...state, hands: [...state.hands] }
      for (const other of others) shuffled.hands[other] = cards.splice(0, state.hands[other].length)
      expect(chooseCard(shuffled, seat).id).toBe(chooseCard(state, seat).id)
    })
  })

  it('do much better than somebody playing any card at all', () => {
    let careless = 0
    let everyone = 0
    for (let game = 1; game <= 40; game++) {
      const scores = totals(playOut(game, (state) => legalCards(state, 0)[(state.moves * 7) % legalCards(state, 0).length]))
      careless += scores[0]
      everyone += scores.reduce((sum, score) => sum + score, 0)
    }
    expect(careless / everyone).toBeGreaterThan(0.33)
  })
})

it('plays whole games out by the rules, and the same way every time', () => {
  const won = new Set()
  for (let game = 1; game <= 60; game++) {
    const state = playOut(game)
    expect(new Set(hearts.allCards(state).map((c) => c.id)).size).toBe(52)
    for (const points of state.sheet) expect([26, 78]).toContain(points.reduce((sum, count) => sum + count, 0))
    won.add(state.status)
  }
  expect([...won].sort()).toEqual(['lost', 'won'])
  expect(playOut(9).sheet).toEqual(playOut(9).sheet)
})

it('can be saved and picked up again at any point in a game', () => {
  // Every step of two games is a couple of thousand positions; comparing them is slow work.
  for (const game of [1, 2]) {
    playOut(game, undefined, (now) => {
      expect(deserializeHearts(JSON.parse(JSON.stringify(serializeHearts(now))))).toEqual(now)
    })
  }
})

it('rejects a save that does not add up', () => {
  const good = () => JSON.parse(JSON.stringify(serializeHearts(createHearts({ gameNumber: 5 }))))
  expect(deserializeHearts(good())).not.toBeNull()
  expect(deserializeHearts(null)).toBeNull()
  expect(deserializeHearts({ ...good(), game: 'golf' })).toBeNull()
  expect(deserializeHearts({ ...good(), version: 99 })).toBeNull()
  expect(deserializeHearts({ ...good(), phase: 'playing', leader: 9 })).toBeNull()
  expect(deserializeHearts({ ...good(), marked: ['nonsense'] })).toBeNull()
  const uneven = good()
  uneven.hands[1].push(uneven.hands[2].pop())
  expect(deserializeHearts(uneven)).toBeNull()
})

it('keeps the hands, the trick and the button on the board at any shape', () => {
  const state = createHearts({ gameNumber: 1 })
  for (const [width, height] of [[1280, 640], [412, 700], [840, 300], [2560, 1300]]) {
    const layout = heartsLayout(width, height, state)
    for (const id of ['t0', 't12', 'o1', 'o3', 'p0', 'p1', 'p2', 'p3']) {
      const { x, y } = layout.piles[id]
      expect(x, id).toBeGreaterThanOrEqual(0)
      expect(y, id).toBeGreaterThanOrEqual(0)
      expect(x + layout.cardW, id).toBeLessThanOrEqual(width + 0.01)
      expect(y + layout.cardH, id).toBeLessThanOrEqual(height + 0.01)
    }
    const { stock, t0 } = layout.piles
    expect(stock.y + (layout.stockSize?.height ?? 0)).toBeLessThanOrEqual(t0.y)
  }
})

it('forces a win without counting it', () => {
  const state = createHearts({ gameNumber: 9 })
  forceWin(state)
  expect(state).toMatchObject({ status: 'won', started: false })
  expect(hearts.cascadeCards(state)).toHaveLength(52)
})
