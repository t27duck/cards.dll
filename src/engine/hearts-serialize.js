/**
 * Saving a game of Hearts and reading it back. As with the other games, a snapshot that does not
 * add up to a playable game is thrown away in favour of a fresh deal.
 */
import { createDeck } from './deck.js'
import { HAND_SIZE, PASS_SIZE, SEATS, totals } from './hearts.js'
import { decodePile, encodeCard } from './serialize.js'

/** @typedef {import('./hearts.js').HeartsState} HeartsState */
/** @typedef {import('./deck.js').Card} Card */

export const HEARTS_SAVE_VERSION = 1

/** @param {HeartsState} state */
export function serializeHearts(state) {
  /** @param {Card[][]} piles */
  const encode = (piles) => piles.map((pile) => pile.map(encodeCard))
  return {
    version: HEARTS_SAVE_VERSION,
    game: 'hearts',
    gameNumber: state.gameNumber,
    timed: state.timed,
    round: state.round,
    phase: state.phase,
    hands: encode(state.hands),
    trick: encode(state.trick),
    taken: encode(state.taken),
    leader: state.leader,
    turn: state.turn,
    broken: state.broken,
    marked: state.marked,
    sheet: state.sheet,
    elapsed: state.elapsed,
    moves: state.moves,
    status: state.status,
    started: state.started,
  }
}

/** @param {unknown} value @returns {Card[][]|null} */
function decodeSeats(value) {
  if (!Array.isArray(value) || value.length !== SEATS) return null
  const piles = value.map(decodePile)
  return piles.every((pile) => pile !== null) ? /** @type {Card[][]} */ (piles) : null
}

/** @param {any} value */
const isSeat = (value) => Number.isInteger(value) && value >= 0 && value < SEATS

/**
 * Whether the cards in hand and on the table are ones play could have reached: everyone who has
 * played to the trick, going round from the leader, is a card down on everyone who has not.
 * @param {HeartsState} state
 */
function adds(state) {
  const { hands, trick, taken, leader, turn, phase, marked } = state
  if (phase === 'passing' || phase === 'received') {
    return (
      hands.every((hand) => hand.length === HAND_SIZE) &&
      marked.length <= PASS_SIZE &&
      marked.every((id) => hands[0].some((card) => card.id === id))
    )
  }
  if (phase === 'scored') return hands.every((hand) => hand.length === 0)

  const played = trick.flat().length
  const size = Math.max(...hands.map((hand) => hand.length))
  if (taken.flat().length === 0 && played === 0 && !hands[leader].some((card) => card.id === '2C')) return false
  if (turn !== (leader + played) % SEATS || size === 0) return played === SEATS && turn === leader
  return hands.every((hand, seat) => {
    const has = (seat - leader + SEATS) % SEATS < played
    return trick[seat].length === (has ? 1 : 0) && hand.length === (has && played < SEATS ? size - 1 : size)
  })
}

/**
 * @param {unknown} raw
 * @returns {HeartsState|null}
 */
export function deserializeHearts(raw) {
  if (!raw || typeof raw !== 'object') return null
  const data = /** @type {any} */ (raw)
  if (data.game !== 'hearts' || data.version > HEARTS_SAVE_VERSION) return null
  if (!['passing', 'received', 'playing', 'scored'].includes(data.phase)) return null
  if (!['playing', 'won', 'lost'].includes(data.status)) return null
  if (!isSeat(data.leader) || !isSeat(data.turn)) return null
  if (!Number.isInteger(data.round) || data.round < 0) return null
  if (!Array.isArray(data.marked)) return null

  const hands = decodeSeats(data.hands)
  const trick = decodeSeats(data.trick)
  const taken = decodeSeats(data.taken)
  if (!hands || !trick || !taken || trick.some((pile) => pile.length > 1)) return null

  const sheetOk =
    Array.isArray(data.sheet) &&
    data.sheet.every(
      (/** @type {any} */ row) => Array.isArray(row) && row.length === SEATS && row.every((points) => Number.isInteger(points)),
    )
  if (!sheetOk) return null

  // Exactly one pack: every card, once.
  /** @param {Card[]} cards */
  const ids = (cards) =>
    cards
      .map((card) => card.id)
      .sort()
      .join(',')
  if (ids([...hands, ...trick, ...taken].flat()) !== ids(createDeck())) return null

  /** @type {HeartsState} */
  const state = {
    gameNumber: Number(data.gameNumber) || 1,
    timed: Boolean(data.timed),
    round: data.round,
    phase: data.phase,
    hands,
    trick,
    taken,
    leader: data.leader,
    turn: data.turn,
    broken: Boolean(data.broken),
    marked: data.marked,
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
