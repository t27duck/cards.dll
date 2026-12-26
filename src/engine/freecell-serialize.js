/**
 * Saving a FreeCell game and reading it back. As with the other games, a snapshot that does not
 * add up to a playable game is thrown away in favour of a fresh deal.
 */
import { createDeck } from './deck.js'
import { CELLS, CELL_IDS, COLUMNS, FOUNDATIONS, FOUNDATION_IDS, TABLEAU_IDS, isWon } from './freecell.js'
import { decodePile, encodeCard } from './serialize.js'

/** @typedef {import('./freecell.js').FreeCellState} FreeCellState */
/** @typedef {import('./deck.js').Card} Card */

export const FREECELL_SAVE_VERSION = 1

/** @param {FreeCellState} state */
export function serializeFreeCell(state) {
  /** @param {Card[][]} piles */
  const encode = (piles) => piles.map((pile) => pile.map(encodeCard))
  return {
    version: FREECELL_SAVE_VERSION,
    game: 'freecell',
    gameNumber: state.gameNumber,
    timed: state.timed,
    cells: encode(state.cells),
    foundations: encode(state.foundations),
    tableau: encode(state.tableau),
    elapsed: state.elapsed,
    moves: state.moves,
    started: state.started,
    history: state.history,
  }
}

const SOURCES = new Set([...CELL_IDS, ...TABLEAU_IDS])
const HOMES = new Set(FOUNDATION_IDS)

/**
 * Whether a history entry is one `undo()` can act on. Shape only.
 * @param {any} record
 */
function isFreeCellMove(record) {
  if (!record || typeof record !== 'object') return false
  if (record.won !== undefined && typeof record.won !== 'boolean') return false
  return (
    SOURCES.has(record.from) &&
    (SOURCES.has(record.to) || HOMES.has(record.to)) &&
    record.from !== record.to &&
    Number.isInteger(record.count) &&
    record.count >= 1 &&
    Array.isArray(record.sentHome) &&
    record.sentHome.every((/** @type {any} */ sent) => sent && SOURCES.has(sent.from) && HOMES.has(sent.to))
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
  // Every card in FreeCell is face up.
  if (piles.some((pile) => !pile || pile.some((card) => !card.faceUp))) return null
  return /** @type {Card[][]} */ (piles)
}

/** Whether a foundation is a run of one suit from the Ace. @param {Card[]} pile */
const isBuiltUp = (pile) => pile.every((card, index) => card.suit === pile[0].suit && card.rank === index + 1)

/**
 * @param {unknown} raw
 * @returns {FreeCellState|null}
 */
export function deserializeFreeCell(raw) {
  if (!raw || typeof raw !== 'object') return null
  const data = /** @type {any} */ (raw)
  if (data.game !== 'freecell' || data.version > FREECELL_SAVE_VERSION) return null

  const cells = decodePiles(data.cells, CELLS)
  const foundations = decodePiles(data.foundations, FOUNDATIONS)
  const tableau = decodePiles(data.tableau, COLUMNS)
  if (!cells || !foundations || !tableau) return null
  if (cells.some((pile) => pile.length > 1) || !foundations.every(isBuiltUp)) return null

  // Exactly one pack: every card, once.
  /** @param {Card[]} cards */
  const ids = (cards) =>
    cards
      .map((card) => card.id)
      .sort()
      .join(',')
  if (ids([...cells, ...foundations, ...tableau].flat()) !== ids(createDeck())) return null

  /** @type {FreeCellState} */
  const state = {
    gameNumber: Number(data.gameNumber) || 1,
    timed: Boolean(data.timed),
    cells,
    foundations,
    tableau,
    score: 0,
    elapsed: Number(data.elapsed) || 0,
    moves: Number(data.moves) || 0,
    history: Array.isArray(data.history) && data.history.every(isFreeCellMove) ? data.history : [],
    status: 'playing',
    started: Boolean(data.started),
  }
  if (isWon(state)) state.status = 'won'
  return state
}
