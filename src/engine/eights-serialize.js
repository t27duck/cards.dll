/**
 * Saving a game of Crazy Eights and reading it back. As with the other games, a snapshot that
 * does not add up to a playable game is thrown away in favour of a fresh deal.
 */
import { SUITS, createDeck } from './deck.js'
import { DRAW_LIMIT, SEATS, isEight, topCard, totals } from './eights.js'
import { decodePile, encodeCard } from './serialize.js'

/** @typedef {import('./eights.js').EightsState} EightsState */
/** @typedef {import('./deck.js').Card} Card */

export const EIGHTS_SAVE_VERSION = 1

/** @param {EightsState} state */
export function serializeEights(state) {
  return {
    version: EIGHTS_SAVE_VERSION,
    game: 'eights',
    gameNumber: state.gameNumber,
    timed: state.timed,
    round: state.round,
    phase: state.phase,
    hands: state.hands.map((hand) => hand.map(encodeCard)),
    stock: state.stock.map(encodeCard),
    waste: state.waste.map(encodeCard),
    called: state.called,
    turn: state.turn,
    drawn: state.drawn,
    shuffles: state.shuffles,
    sheet: state.sheet,
    elapsed: state.elapsed,
    moves: state.moves,
    status: state.status,
    started: state.started,
  }
}

/** @param {any} value */
const isCount = (value) => Number.isInteger(value) && value >= 0

/** Whether the cards and the turn are ones play could have reached. @param {EightsState} state */
function adds(state) {
  const { phase, hands, waste, called, turn, drawn, status } = state
  if (waste.length === 0) return false
  if (phase === 'over' || phase === 'scored') return true
  // The rest of a hand still being played.
  if (status !== 'playing' || hands.some((hand) => hand.length === 0)) return false
  // An eight waiting for its suit may be one just drawn, and could yet go back to the hand.
  const own = phase === 'choosing' ? [...hands[turn], topCard(state)] : hands[turn]
  if (drawn.length > DRAW_LIMIT || !drawn.every((id) => own.some((card) => card.id === id))) return false
  if (phase === 'choosing') return turn === 0 && waste.length > 1 && isEight(topCard(state))
  return isEight(topCard(state)) === (called !== null)
}

/**
 * @param {unknown} raw
 * @returns {EightsState|null}
 */
export function deserializeEights(raw) {
  if (!raw || typeof raw !== 'object') return null
  const data = /** @type {any} */ (raw)
  if (data.game !== 'eights' || data.version > EIGHTS_SAVE_VERSION) return null
  if (!['playing', 'choosing', 'over', 'scored'].includes(data.phase)) return null
  if (!['playing', 'won', 'lost'].includes(data.status)) return null
  if (!isCount(data.round) || !isCount(data.shuffles) || !isCount(data.turn) || data.turn >= SEATS) return null
  if (data.called !== null && !SUITS.includes(data.called)) return null
  if (!Array.isArray(data.drawn)) return null
  if (!Array.isArray(data.hands) || data.hands.length !== SEATS) return null

  const hands = data.hands.map(decodePile)
  const stock = decodePile(data.stock)
  const waste = decodePile(data.waste)
  if (!stock || !waste || hands.includes(null)) return null

  const sheetOk =
    Array.isArray(data.sheet) &&
    data.sheet.every((/** @type {any} */ row) => Array.isArray(row) && row.length === SEATS && row.every(isCount))
  if (!sheetOk) return null

  // Exactly one pack: every card, once.
  /** @param {Card[]} cards */
  const ids = (cards) =>
    cards
      .map((card) => card.id)
      .sort()
      .join(',')
  if (ids([...hands.flat(), ...stock, ...waste]) !== ids(createDeck())) return null

  /** @type {EightsState} */
  const state = {
    gameNumber: Number(data.gameNumber) || 1,
    timed: Boolean(data.timed),
    round: data.round,
    phase: data.phase,
    hands,
    stock,
    waste,
    called: data.called,
    turn: data.turn,
    drawn: data.drawn,
    shuffles: data.shuffles,
    sheet: data.sheet,
    score: 0,
    elapsed: Number(data.elapsed) || 0,
    moves: Number(data.moves) || 0,
    history: [],
    status: data.status,
    started: Boolean(data.started),
  }
  if (!adds(state)) return null
  state.score = totals(state)[0]
  return state
}
