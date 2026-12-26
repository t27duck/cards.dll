/**
 * FreeCell: all 52 cards dealt face up over eight columns, four free cells that hold a card
 * apiece, and four foundations built up from the Ace in suit.
 *
 * Only one card really moves at a time. A run moves together as a shorthand for walking it over
 * through the free cells and empty columns, so how long a run may be depends on how many of
 * those are open.
 *
 * As Windows did, cards nothing can need any more go home by themselves. That is played out a
 * card at a time by {@link autoPlayStep}, and belongs to the player's move that allowed it, so
 * one undo takes the lot back.
 */
import { ACE, KING, SUITS, createCard, isRed } from './deck.js'
import { randomGameNumber } from './rng.js'
import { canPlaceOnFoundation, canStackOnTableau, isMovableRun } from './rules.js'

/** @typedef {import('./deck.js').Card} Card */
/** @typedef {import('./deck.js').Rank} Rank */
/** @typedef {import('./deck.js').Suit} Suit */
/** @typedef {'cell'|'foundation'|'tableau'} PileKind */

/**
 * @typedef {object} FreeCellMove
 * @property {string} from pile id the cards left
 * @property {string} to pile id the cards landed on
 * @property {number} count
 * @property {{ from: string, to: string }[]} sentHome cards that went home by themselves after it
 * @property {boolean} [won] whether the game was won by this move, or by what followed it
 */

/**
 * @typedef {object} FreeCellState
 * @property {number} gameNumber
 * @property {boolean} timed
 * @property {Card[][]} cells each empty or holding one card
 * @property {Card[][]} foundations
 * @property {Card[][]} tableau
 * @property {number} score always 0: FreeCell is not scored
 * @property {number} elapsed seconds of play
 * @property {number} moves
 * @property {FreeCellMove[]} history
 * @property {'playing'|'won'} status
 * @property {boolean} started whether the player has made their first move
 */

export const COLUMNS = 8
export const CELLS = 4
export const FOUNDATIONS = 4
export const TABLEAU_IDS = Array.from({ length: COLUMNS }, (_, index) => `t${index}`)
export const CELL_IDS = Array.from({ length: CELLS }, (_, index) => `c${index}`)
export const FOUNDATION_IDS = Array.from({ length: FOUNDATIONS }, (_, index) => `f${index}`)

/** The order Windows FreeCell kept its suits in, which its deals depend on. */
const DEAL_SUITS = /** @type {Suit[]} */ (['C', 'D', 'H', 'S'])

/**
 * Deals exactly as Windows FreeCell did, so a game number here is the same game it was there:
 * the pack in order of rank, shuffled by Microsoft C's `rand()`, dealt in rows across the
 * columns.
 * @param {number} gameNumber
 * @returns {Card[][]}
 */
export function dealFreeCell(gameNumber) {
  /** @type {Card[]} */
  const deck = []
  for (let rank = ACE; rank <= KING; rank++) {
    for (const suit of DEAL_SUITS) deck.push(createCard(/** @type {Rank} */ (rank), suit, true))
  }

  let seed = gameNumber | 0
  const rand = () => {
    seed = (Math.imul(seed, 214013) + 2531011) | 0
    return (seed >>> 16) & 0x7fff
  }

  /** @type {Card[][]} */
  const tableau = TABLEAU_IDS.map(() => [])
  for (let dealt = 0; deck.length > 0; dealt++) {
    const chosen = rand() % deck.length
    // The last card left fills the gap the chosen one leaves.
    const last = /** @type {Card} */ (deck.pop())
    const card = chosen === deck.length ? last : deck[chosen]
    if (card !== last) deck[chosen] = last
    tableau[dealt % COLUMNS].push(card)
  }
  return tableau
}

/**
 * @param {string} pileId
 * @returns {PileKind}
 */
export function pileKind(pileId) {
  if (/^c[0-3]$/.test(pileId)) return 'cell'
  if (/^f[0-3]$/.test(pileId)) return 'foundation'
  if (/^t[0-7]$/.test(pileId)) return 'tableau'
  throw new Error(`unknown pile id: ${pileId}`)
}

/**
 * @param {FreeCellState} state
 * @param {string} pileId
 * @returns {Card[]}
 */
export function getPile(state, pileId) {
  const index = Number(pileId.slice(1))
  switch (pileKind(pileId)) {
    case 'cell':
      return state.cells[index]
    case 'foundation':
      return state.foundations[index]
    default:
      return state.tableau[index]
  }
}

/** @param {Card[]} pile @returns {Card|undefined} */
const topOf = (pile) => pile[pile.length - 1]

/**
 * @param {{ gameNumber?: number, timed?: boolean }} [options]
 * @returns {FreeCellState}
 */
export function createFreeCell(options = {}) {
  const gameNumber = options.gameNumber ?? randomGameNumber()
  return {
    gameNumber,
    timed: options.timed ?? false,
    cells: CELL_IDS.map(() => []),
    foundations: FOUNDATION_IDS.map(() => []),
    tableau: dealFreeCell(gameNumber),
    score: 0,
    elapsed: 0,
    moves: 0,
    history: [],
    status: 'playing',
    started: false,
  }
}

/** @param {Card[][]} piles */
const emptyAmong = (piles) => piles.filter((pile) => pile.length === 0).length

/**
 * The longest run that can be walked over one card at a time: a card per free cell and the one
 * in hand, doubled by every empty column to park a part of the run in. An empty column being
 * moved to is not there to park in.
 * @param {FreeCellState} state
 * @param {boolean} [toEmptyColumn]
 */
export function maxRun(state, toEmptyColumn = false) {
  const columns = emptyAmong(state.tableau) - (toEmptyColumn ? 1 : 0)
  return (emptyAmong(state.cells) + 1) * 2 ** columns
}

/**
 * Cards on a foundation are home for good, as in Windows.
 * @param {FreeCellState} state
 * @param {string} fromId
 * @param {number} count
 */
export function canTake(state, fromId, count) {
  const kind = pileKind(fromId)
  if (kind === 'foundation') return false
  const pile = getPile(state, fromId)
  if (count < 1 || count > pile.length) return false
  if (kind === 'cell') return true
  return count <= maxRun(state) && isMovableRun(pile, pile.length - count)
}

/**
 * @param {FreeCellState} state
 * @param {string} fromId
 * @param {string} toId
 * @param {number} [count]
 */
export function canMove(state, fromId, toId, count = 1) {
  if (state.status !== 'playing' || fromId === toId) return false
  if (!canTake(state, fromId, count)) return false

  const from = getPile(state, fromId)
  const moving = from[from.length - count]
  const target = getPile(state, toId)
  switch (pileKind(toId)) {
    case 'cell':
      return count === 1 && target.length === 0
    case 'foundation':
      return count === 1 && canPlaceOnFoundation(moving, target)
    default:
      if (target.length === 0) return count <= maxRun(state, true)
      return canStackOnTableau(moving, topOf(target))
  }
}

/**
 * Why a run cannot be picked up, or put on a pile, when all that stops it is its length.
 * @param {FreeCellState} state
 * @param {string} fromId
 * @param {number} count
 * @param {string} [toId]
 * @returns {string|null}
 */
export function moveRefusal(state, fromId, count, toId) {
  if (state.status !== 'playing' || fromId === toId || pileKind(fromId) !== 'tableau') return null
  const from = getPile(state, fromId)
  if (!isMovableRun(from, from.length - count)) return null

  let toEmpty = false
  if (toId !== undefined) {
    if (pileKind(toId) !== 'tableau') return null
    const target = getPile(state, toId)
    toEmpty = target.length === 0
    if (!toEmpty && !canStackOnTableau(from[from.length - count], topOf(target))) return null
  }

  const limit = maxRun(state, toEmpty)
  if (count <= limit) return null
  const cards = limit === 1 ? '1 card' : `${limit} cards`
  return `Only room to move ${cards}${toEmpty ? ' to an empty column' : ' at a time'}, not ${count}.`
}

/** @param {FreeCellState} state */
export function isWon(state) {
  return state.foundations.every((pile) => pile.length === 13)
}

/**
 * @param {FreeCellState} state
 * @param {FreeCellMove} record the move that may have won it
 */
function settleIfWon(state, record) {
  if (!isWon(state)) return
  state.status = 'won'
  record.won = true
}

/**
 * @param {FreeCellState} state
 * @param {string} fromId
 * @param {string} toId
 * @param {number} [count]
 * @returns {boolean} whether the move was legal and applied
 */
export function move(state, fromId, toId, count = 1) {
  if (!canMove(state, fromId, toId, count)) return false

  const from = getPile(state, fromId)
  getPile(state, toId).push(...from.splice(from.length - count, count))

  /** @type {FreeCellMove} */
  const record = { from: fromId, to: toId, count, sentHome: [] }
  settleIfWon(state, record)
  state.moves++
  state.started = true
  state.history.push(record)
  return true
}

/**
 * The foundation that will take a pile's top card, preferring the one its suit is already on.
 * @param {FreeCellState} state
 * @param {string} fromId
 * @returns {string|null}
 */
function foundationFor(state, fromId) {
  const card = topOf(getPile(state, fromId))
  if (!card || pileKind(fromId) === 'foundation') return null
  return FOUNDATION_IDS.find((id) => canPlaceOnFoundation(card, getPile(state, id))) ?? null
}

/**
 * The double-click shortcut: sends a pile's top card home or, if it cannot go yet, from its
 * column to a free cell, which is what a double-click did in Windows.
 * @param {FreeCellState} state
 * @param {string} fromId
 */
export function sendAway(state, fromId) {
  const home = foundationFor(state, fromId)
  if (home) return move(state, fromId, home)
  if (pileKind(fromId) !== 'tableau') return false
  const cell = CELL_IDS.find((id) => getPile(state, id).length === 0)
  return cell ? move(state, fromId, cell) : false
}

/**
 * Whether no card still in play could want to be placed on this one: the only two that ever
 * could, one rank down in the other colour, are home. Aces are never placed on a 2, since an Ace
 * can always go home itself.
 * @param {FreeCellState} state
 * @param {Card} card
 */
function isSpare(state, card) {
  if (card.rank <= 2) return true
  const others = state.foundations.filter(
    (pile) => pile.length >= card.rank - 1 && isRed(pile[0]) !== isRed(card),
  )
  return others.length === 2
}

/**
 * The next card that can go home without the player ever missing it.
 * @param {FreeCellState} state
 * @returns {{ from: string, to: string }|null}
 */
function nextSpare(state) {
  // Nothing plays itself before the player has: the deal is theirs to look over.
  if (state.status !== 'playing' || state.history.length === 0) return null
  for (const from of [...CELL_IDS, ...TABLEAU_IDS]) {
    const to = foundationFor(state, from)
    if (to && isSpare(state, /** @type {Card} */ (topOf(getPile(state, from))))) return { from, to }
  }
  return null
}

/** @param {FreeCellState} state */
export const canAutoPlay = (state) => nextSpare(state) !== null

/**
 * Sends one spare card home, as part of the player's last move.
 * @param {FreeCellState} state
 * @returns {boolean} whether there was one
 */
export function autoPlayStep(state) {
  const next = nextSpare(state)
  if (!next) return false
  getPile(state, next.to).push(/** @type {Card} */ (getPile(state, next.from).pop()))
  const record = state.history[state.history.length - 1]
  record.sentHome.push(next)
  settleIfWon(state, record)
  return true
}

/**
 * Takes back the last move, and every card that went home because of it.
 * @param {FreeCellState} state
 * @returns {boolean} whether there was anything to undo
 */
export function undo(state) {
  const record = state.history.pop()
  if (!record) return false

  for (const { from, to } of [...record.sentHome].reverse()) {
    getPile(state, from).push(/** @type {Card} */ (getPile(state, to).pop()))
  }
  const to = getPile(state, record.to)
  getPile(state, record.from).push(...to.splice(to.length - record.count, record.count))
  if (record.won) state.status = 'playing'
  return true
}

/**
 * True when nothing can move. An open cell or column always leaves a move, so this is only ever
 * a full table with no card that fits anywhere.
 * @param {FreeCellState} state
 */
export function isStuck(state) {
  if (state.status !== 'playing') return false
  if (emptyAmong(state.cells) > 0 || emptyAmong(state.tableau) > 0) return false
  return [...CELL_IDS, ...TABLEAU_IDS].every(
    (from) => !foundationFor(state, from) && !TABLEAU_IDS.some((to) => canMove(state, from, to)),
  )
}

/** @param {FreeCellState} state */
export const cardsLeft = (state) => 52 - state.foundations.flat().length

/** @param {FreeCellState} state @param {number} seconds */
export function setElapsed(state, seconds) {
  state.elapsed = seconds
}

/**
 * Debug shortcut: sends every card home and declares the game won, leaving it unstarted so it
 * never reaches the statistics.
 * @param {FreeCellState} state
 */
export function forceWin(state) {
  const cards = [...state.cells, ...state.foundations, ...state.tableau].flat()
  state.cells = CELL_IDS.map(() => [])
  state.tableau = TABLEAU_IDS.map(() => [])
  state.foundations = SUITS.map((suit) =>
    cards.filter((card) => card.suit === suit).sort((a, b) => a.rank - b.rank),
  )
  state.elapsed = 0
  state.moves = 0
  state.history = []
  state.started = false
  state.status = 'won'
}
