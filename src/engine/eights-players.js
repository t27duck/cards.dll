/**
 * The computer players in Crazy Eights.
 *
 * They play by rules of thumb, and only from what anyone sitting there could know: their own
 * hand, the discard to match, and how many cards the others hold. They never look at another
 * hand. Given the same cards they always do the same thing, so a numbered game can be played
 * again.
 */
import { SUITS } from './deck.js'
import { isEight, legalCards, pointsIn, pointsOf } from './eights.js'

/** @typedef {import('./deck.js').Card} Card */
/** @typedef {import('./deck.js').Suit} Suit */
/** @typedef {import('./eights.js').EightsState} EightsState */

/** Somebody else with this few cards may be about to go out. */
const NEARLY_OUT = 2

/**
 * The item a rating likes best; the first of equals.
 * @template T
 * @param {T[]} items
 * @param {(item: T) => number} rate
 */
const best = (items, rate) => items.reduce((top, item) => (rate(item) > rate(top) ? item : top))

/**
 * The suit to name with an eight: the one held most of, and the dearer cards of equals.
 * @param {Card[]} hand what is left once the eight has gone
 * @param {Suit} own the eight's own suit, for a hand with nothing but eights in it
 * @returns {Suit}
 */
export function chooseSuit(hand, own) {
  const rest = hand.filter((card) => !isEight(card))
  if (rest.length === 0) return own
  return best(SUITS, (suit) => {
    const cards = rest.filter((card) => card.suit === suit)
    return cards.length * 100 + pointsIn(cards)
  })
}

/**
 * @param {EightsState} state
 * @param {number} seat which must have something to play
 * @returns {Card}
 */
export function chooseCard(state, seat) {
  const legal = legalCards(state, seat)
  const hand = state.hands[seat]
  const danger = state.hands.some((cards, other) => other !== seat && cards.length <= NEARLY_OUT)

  return best(legal, (card) => {
    // An eight will go on anything, so it is kept for when nothing else will -- until somebody
    // is about to go out, when being caught with it costs 50.
    if (isEight(card)) return danger ? 1000 : -1000
    // Stay in a suit there is more of; then be rid of the dearest card, sooner if time is short.
    const following = hand.filter((other) => other !== card && !isEight(other) && other.suit === card.suit).length
    return following * (danger ? 1 : 4) + pointsOf(card)
  })
}
