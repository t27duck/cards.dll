/**
 * Saving a Cruel game and reading it back. As with the other games, a snapshot that does not add
 * up to a playable game is thrown away in favour of a fresh deal.
 */
import { createDeck } from './deck.js'
import { FOUNDATION_IDS, FOUNDATION_SUITS, STACKS, TABLEAU_IDS, isWon, scoreOf } from './cruel.js'
import { decodePile, encodeCard } from './serialize.js'

/** @typedef {import('./cruel.js').CruelState} CruelState */
/** @typedef {import('./deck.js').Card} Card */

export const CRUEL_SAVE_VERSION = 1

/** @param {CruelState} state */
export function serializeCruel(state) {
  /** @param {Card[][]} piles */
  const encode = (piles) => piles.map((pile) => pile.map(encodeCard))
  return {
    version: CRUEL_SAVE_VERSION,
    game: 'cruel',
    gameNumber: state.gameNumber,
    timed: state.timed,
    foundations: encode(state.foundations),
    tableau: encode(state.tableau),
    elapsed: state.elapsed,
    moves: state.moves,
    started: state.started,
    history: state.history,
  }
}

/**
 * Whether a history entry is one `undo()` can act on. Shape only.
 * @param {any} record
 */
function isCruelMove(record) {
  if (!record || typeof record !== 'object') return false
  if (record.kind === 'redeal') {
    return (
      Array.isArray(record.sizes) &&
      record.sizes.length === STACKS &&
      record.sizes.every((/** @type {any} */ size) => Number.isInteger(size) && size >= 0)
    )
  }
  if (record.won !== undefined && typeof record.won !== 'boolean') return false
  return (
    record.kind === 'move' &&
    TABLEAU_IDS.includes(record.from) &&
    (TABLEAU_IDS.includes(record.to) || FOUNDATION_IDS.includes(record.to)) &&
    record.from !== record.to
  )
}

/**
 * @param {unknown} value
 * @param {number} count how many piles there must be
 * @returns {Card[][]|null}
 */
function decodePiles(value, count) {
  if (!Array.isArray(value) || value.length !== count) return null
  const piles = value.map(decodePile)
  // Every card in Cruel is face up.
  if (piles.some((pile) => !pile || pile.some((card) => !card.faceUp))) return null
  return /** @type {Card[][]} */ (piles)
}

/**
 * @param {unknown} raw
 * @returns {CruelState|null}
 */
export function deserializeCruel(raw) {
  if (!raw || typeof raw !== 'object') return null
  const data = /** @type {any} */ (raw)
  if (data.game !== 'cruel' || data.version > CRUEL_SAVE_VERSION) return null

  const foundations = decodePiles(data.foundations, FOUNDATION_SUITS.length)
  const tableau = decodePiles(data.tableau, STACKS)
  if (!foundations || !tableau) return null

  // Each foundation is its own suit from the Ace, which never leaves it.
  const builtUp = foundations.every(
    (pile, index) =>
      pile.length > 0 && pile.every((card, at) => card.suit === FOUNDATION_SUITS[index] && card.rank === at + 1),
  )
  if (!builtUp) return null

  // Exactly one pack: every card, once.
  /** @param {Card[]} cards */
  const ids = (cards) =>
    cards
      .map((card) => card.id)
      .sort()
      .join(',')
  if (ids([...foundations, ...tableau].flat()) !== ids(createDeck())) return null

  /** @type {CruelState} */
  const state = {
    gameNumber: Number(data.gameNumber) || 1,
    timed: Boolean(data.timed),
    foundations,
    tableau,
    score: 0,
    elapsed: Number(data.elapsed) || 0,
    moves: Number(data.moves) || 0,
    history: Array.isArray(data.history) && data.history.every(isCruelMove) ? data.history : [],
    status: 'playing',
    started: Boolean(data.started),
  }
  state.score = scoreOf(state)
  if (isWon(state)) state.status = 'won'
  return state
}
