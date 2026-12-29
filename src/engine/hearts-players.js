/**
 * The computer players in Hearts.
 *
 * They play by rules of thumb, and only from what anyone sitting there could know: their own
 * hand, the trick on the table, and the cards already played. They never look at another hand.
 * Given the same cards they always do the same thing, so a numbered game can be played again.
 */
import { createDeck } from './deck.js'
import { PASS_SIZE, legalCards, pointsIn, pointsOf, strength, suitLed, trickWinner } from './hearts.js'

/** @typedef {import('./deck.js').Card} Card */
/** @typedef {import('./deck.js').Suit} Suit */
/** @typedef {import('./hearts.js').HeartsState} HeartsState */

const QUEEN = 12

/** Spades enough to keep the Queen from being forced out. */
const SAFE_SPADES = 5

/** Points one player must hold, with nobody else holding any, to look like shooting the moon. */
const MOON_THREAT = 10

/**
 * The card a rating likes best; the first of equals.
 * @param {Card[]} cards
 * @param {(card: Card) => number} rate
 */
const best = (cards, rate) => cards.reduce((top, card) => (rate(card) > rate(top) ? card : top))

/** @param {Card[]} cards */
const highest = (cards) => best(cards, strength)
/** @param {Card[]} cards */
const lowest = (cards) => best(cards, (card) => -strength(card))

/** @param {Card[]} cards */
const withoutQueen = (cards) => cards.filter((card) => card.id !== 'QS')

/**
 * The three cards most worth being rid of.
 * @param {Card[]} hand
 * @returns {Card[]}
 */
export function choosePass(hand) {
  /** @param {Suit} suit */
  const count = (suit) => hand.filter((card) => card.suit === suit).length

  /** @param {Card} card */
  const danger = (card) => {
    const power = strength(card)
    if (card.suit === 'S') {
      // Low Spades are cover for the high ones, and with plenty of cover those are safe to keep.
      if (power < QUEEN || count('S') >= SAFE_SPADES) return 0
      return card.id === 'QS' ? 100 : 90
    }
    if (card.suit === 'H') return power + 6
    // High cards in a short suit first: they win tricks, and a suit run out of is a chance to
    // throw points on somebody else.
    return power + Math.max(0, 5 - count(card.suit)) * 2
  }
  return [...hand].sort((a, b) => danger(b) - danger(a)).slice(0, PASS_SIZE)
}

/**
 * Somebody else who has every point so far, and enough of them to be after the lot.
 * @param {HeartsState} state
 * @param {number} seat
 * @returns {number|null}
 */
function moonThreat(state, seat) {
  const points = state.taken.map(pointsIn)
  const holders = points.flatMap((count, holder) => (count > 0 ? [holder] : []))
  const [holder] = holders
  return holders.length === 1 && holder !== seat && points[holder] >= MOON_THREAT ? holder : null
}

/**
 * @param {HeartsState} state
 * @param {Card[]} legal
 * @param {Card[]} unseen the cards that must be in the other hands
 */
function chooseLead(state, legal, unseen) {
  const queenOut = unseen.some((card) => card.id === 'QS')
  const holdsHighSpade = legal.some((card) => card.suit === 'S' && strength(card) >= QUEEN)

  // Spades below the Queen draw her out of somebody else's hand.
  if (queenOut && !holdsHighSpade) {
    const spades = legal.filter((card) => card.suit === 'S')
    if (spades.length > 0) return highest(spades)
  }

  /** How likely leading a card is to end badly. @param {Card} card */
  const risk = (card) => {
    const others = unseen.filter((other) => other.suit === card.suit)
    // With none left out there it is sure to win, and everybody throws what they like on it.
    const beats = others.length === 0 ? 1.5 : others.filter((other) => strength(other) < strength(card)).length / others.length
    if (card.id === 'QS') return beats + 3
    if (card.suit === 'S' && strength(card) > QUEEN && queenOut) return beats + 2
    return beats + (card.suit === 'H' ? 0.2 : 0)
  }
  return best(legal, (card) => -risk(card) + strength(card) / 1000)
}

/**
 * Out of the suit led, so anything goes and nothing can win.
 * @param {Card[]} legal
 * @param {boolean} queenOut
 * @param {boolean} feedsThreat whether the trick is going to somebody shooting the moon
 */
function chooseDiscard(legal, queenOut, feedsThreat) {
  if (feedsThreat) {
    const harmless = legal.filter((card) => pointsOf(card) === 0)
    if (harmless.length > 0) return highest(harmless)
    return lowest(legal)
  }
  return best(legal, (card) => {
    if (card.id === 'QS') return 100
    if (card.suit === 'S' && strength(card) > QUEEN && queenOut) return 50 + strength(card)
    return strength(card) + (card.suit === 'H' ? 5 : 0)
  })
}

/**
 * @param {HeartsState} state
 * @param {number} seat
 * @returns {Card}
 */
export function chooseCard(state, seat) {
  const legal = legalCards(state, seat)
  if (legal.length === 1) return legal[0]

  const seen = new Set([...state.hands[seat], ...state.trick.flat(), ...state.taken.flat()].map((card) => card.id))
  const unseen = createDeck().filter((card) => !seen.has(card.id))
  const queenOut = unseen.some((card) => card.id === 'QS')

  const led = suitLed(state)
  if (!led) return chooseLead(state, legal, unseen)

  const winner = trickWinner(state)
  const table = state.trick.flat()
  const points = pointsIn(table)
  const threat = moonThreat(state, seat)
  if (legal[0].suit !== led) return chooseDiscard(legal, queenOut, threat === winner)

  const toBeat = strength(state.trick[winner][0])
  const under = legal.filter((card) => strength(card) < toBeat)
  const over = legal.filter((card) => strength(card) > toBeat)
  const last = table.length === state.trick.length - 1
  // Nothing on the first trick can cost anything.
  const firstTrick = state.taken.every((cards) => cards.length === 0)

  // A few points now are cheaper than 26, so take a trick away from anyone after the moon.
  if (threat === winner && points > 0 && over.length > 0) return highest(over)

  // A free trick is the time to be rid of a high card.
  if (firstTrick || (last && points === 0)) {
    const spare = withoutQueen(legal)
    if (spare.length > 0) return highest(spare)
  }

  if (under.length > 0) return under.find((card) => card.id === 'QS') ?? highest(under)

  // Bound to go over. Last to play, that wins, so win with the highest; otherwise go over by as
  // little as possible, in the hope of somebody going higher.
  const spare = withoutQueen(over)
  if (spare.length === 0) return over[0]
  return last ? highest(spare) : lowest(spare)
}
