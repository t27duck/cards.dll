/**
 * Cruel: the four Aces start the foundations, and the other 48 cards are dealt face up into
 * twelve stacks of four.
 *
 * - The top card of a stack goes on its foundation if it is one rank above the card there, or on
 *   another stack if it is the same suit and one rank below the top card there. Cards move one
 *   at a time, and an emptied stack stays empty.
 * - The stacks may be dealt again as often as the player likes. They are gathered in order and
 *   laid out in fours without shuffling, so cards that were next to each other stay that way,
 *   and what changes is which of them end up on top. The last stack takes any left over.
 *
 * The score is the number of cards left in the stacks, so lower is better. As in Golf it is read
 * off the board after every change rather than kept as a running total.
 */
import { ACE, createDeck } from './deck.js'
import { createRng, randomGameNumber, shuffle } from './rng.js'
import { canPlaceOnFoundation } from './rules.js'

/** @typedef {import('./deck.js').Card} Card */
/** @typedef {import('./deck.js').Suit} Suit */
/** @typedef {'stock'|'foundation'|'tableau'} PileKind */

/**
 * @typedef {{ kind: 'move', from: string, to: string, won?: boolean }} CruelPlay
 * @typedef {{ kind: 'redeal', sizes: number[] }} CruelRedeal `sizes` is how many cards each stack
 *   held before it, which is all it takes to put them back
 * @typedef {CruelPlay | CruelRedeal} CruelMove
 */

/**
 * @typedef {object} CruelState
 * @property {number} gameNumber
 * @property {boolean} timed
 * @property {Card[][]} foundations one per suit, in the order of {@link FOUNDATION_SUITS}
 * @property {Card[][]} tableau
 * @property {number} score
 * @property {number} elapsed seconds of play
 * @property {number} moves
 * @property {CruelMove[]} history
 * @property {'playing'|'won'} status
 * @property {boolean} started whether the player has made their first move
 */

export const STACKS = 12
export const STACK_SIZE = 4
export const TABLEAU_IDS = Array.from({ length: STACKS }, (_, index) => `t${index}`)

/** Left to right, as Windows laid the Aces out. */
export const FOUNDATION_SUITS = /** @type {Suit[]} */ (['C', 'D', 'H', 'S'])
export const FOUNDATION_IDS = FOUNDATION_SUITS.map((_, index) => `f${index}`)

/**
 * The stock never holds a card: it is the Deal button.
 * @param {string} pileId
 * @returns {PileKind}
 */
export function pileKind(pileId) {
  if (pileId === 'stock') return 'stock'
  if (FOUNDATION_IDS.includes(pileId)) return 'foundation'
  if (TABLEAU_IDS.includes(pileId)) return 'tableau'
  throw new Error(`unknown pile id: ${pileId}`)
}

/**
 * @param {CruelState} state
 * @param {string} pileId
 * @returns {Card[]}
 */
export function getPile(state, pileId) {
  const index = Number(pileId.slice(1))
  switch (pileKind(pileId)) {
    case 'stock':
      return []
    case 'foundation':
      return state.foundations[index]
    default:
      return state.tableau[index]
  }
}

/** @param {Card[]} pile @returns {Card|undefined} */
const topOf = (pile) => pile[pile.length - 1]

/** @param {CruelState} state */
export const scoreOf = (state) => state.tableau.flat().length

/**
 * @param {Card[]} cards
 * @returns {Card[][]} the cards laid out in order, a full stack at a time
 */
const layOut = (cards) =>
  TABLEAU_IDS.map((_, index) => cards.slice(index * STACK_SIZE, (index + 1) * STACK_SIZE))

/**
 * @param {{ gameNumber?: number, timed?: boolean }} [options]
 * @returns {CruelState}
 */
export function createCruel(options = {}) {
  const gameNumber = options.gameNumber ?? randomGameNumber()
  const deck = createDeck()
  for (const card of deck) card.faceUp = true
  const rest = shuffle(
    deck.filter((card) => card.rank !== ACE),
    createRng(gameNumber),
  )

  /** @type {CruelState} */
  const state = {
    gameNumber,
    timed: options.timed ?? false,
    foundations: FOUNDATION_SUITS.map((suit) => deck.filter((card) => card.rank === ACE && card.suit === suit)),
    tableau: layOut(rest),
    score: 0,
    elapsed: 0,
    moves: 0,
    history: [],
    status: 'playing',
    started: false,
  }
  state.score = scoreOf(state)
  return state
}

/**
 * Whether a card may be lifted: the top card of a stack.
 * @param {CruelState} state
 * @param {string} fromId
 * @param {number} [count]
 */
export function canTake(state, fromId, count = 1) {
  return count === 1 && pileKind(fromId) === 'tableau' && getPile(state, fromId).length > 0
}

/**
 * @param {CruelState} state
 * @param {string} fromId
 * @param {string} toId
 * @param {number} [count]
 */
export function canMove(state, fromId, toId, count = 1) {
  if (state.status !== 'playing' || fromId === toId || !canTake(state, fromId, count)) return false
  const card = /** @type {Card} */ (topOf(getPile(state, fromId)))
  const target = getPile(state, toId)
  switch (pileKind(toId)) {
    case 'stock':
      return false
    case 'foundation':
      return canPlaceOnFoundation(card, target)
    default: {
      const onto = topOf(target)
      return onto !== undefined && card.suit === onto.suit && card.rank === onto.rank - 1
    }
  }
}

/**
 * Why a card did not go where it was put, for the one rule that other games lead a player to
 * expect otherwise.
 * @param {CruelState} state
 * @param {string} fromId
 * @param {number} count
 * @param {string} [toId]
 * @returns {string|null}
 */
export function moveRefusal(state, fromId, count, toId) {
  if (state.status !== 'playing' || toId === undefined || fromId === toId) return null
  if (pileKind(toId) !== 'tableau' || getPile(state, toId).length > 0) return null
  return 'Nothing can go on an empty stack.'
}

/** @param {CruelState} state */
export function isWon(state) {
  return state.tableau.every((stack) => stack.length === 0)
}

/**
 * @param {CruelState} state
 * @param {CruelMove} record
 */
function finish(state, record) {
  state.score = scoreOf(state)
  state.moves++
  state.started = true
  state.history.push(record)
}

/**
 * @param {CruelState} state
 * @param {string} fromId
 * @param {string} toId
 * @param {number} [count]
 * @returns {boolean} whether the move was legal and applied
 */
export function move(state, fromId, toId, count = 1) {
  if (!canMove(state, fromId, toId, count)) return false
  getPile(state, toId).push(/** @type {Card} */ (getPile(state, fromId).pop()))

  /** @type {CruelPlay} */
  const record = { kind: 'move', from: fromId, to: toId }
  if (isWon(state)) {
    state.status = 'won'
    record.won = true
  }
  finish(state, record)
  return true
}

/**
 * The double-click shortcut: sends a stack's top card to its foundation if it can go.
 * @param {CruelState} state
 * @param {string} fromId
 */
export function sendHome(state, fromId) {
  const home = FOUNDATION_IDS.find((id) => canMove(state, fromId, id))
  return home ? move(state, fromId, home) : false
}

/**
 * Whether dealing the stacks again would change them. It never does twice running, nor before
 * the first move.
 * @param {CruelState} state
 */
export function canRedeal(state) {
  if (state.status !== 'playing') return false
  const dealt = layOut(state.tableau.flat())
  return dealt.some((stack, index) => stack.length !== state.tableau[index].length)
}

/**
 * Gathers the stacks in order and lays them out again in fours.
 * @param {CruelState} state
 */
export function redeal(state) {
  if (!canRedeal(state)) return false
  const sizes = state.tableau.map((stack) => stack.length)
  state.tableau = layOut(state.tableau.flat())
  finish(state, { kind: 'redeal', sizes })
  return true
}

/**
 * Why the Deal button did nothing, for the status bar.
 * @param {CruelState} state
 * @returns {string|null}
 */
export function redealRefusal(state) {
  if (state.status !== 'playing' || canRedeal(state)) return null
  return 'Dealing now would not change the stacks.'
}

/**
 * Reverses the last change. Windows would not go back past a re-deal; this goes all the way, as
 * every other game here does.
 * @param {CruelState} state
 */
export function undo(state) {
  const record = state.history.pop()
  if (!record) return false

  if (record.kind === 'redeal') {
    const cards = state.tableau.flat()
    state.tableau = record.sizes.map((size) => cards.splice(0, size))
  } else {
    getPile(state, record.from).push(/** @type {Card} */ (getPile(state, record.to).pop()))
    if (record.won) state.status = 'playing'
  }
  state.score = scoreOf(state)
  return true
}

/**
 * True once no card can move and dealing again would not help.
 * @param {CruelState} state
 */
export function isStuck(state) {
  if (state.status !== 'playing' || canRedeal(state)) return false
  const targets = [...FOUNDATION_IDS, ...TABLEAU_IDS]
  return !TABLEAU_IDS.some((from) => targets.some((to) => canMove(state, from, to)))
}

/** @param {CruelState} state @param {number} seconds */
export function setElapsed(state, seconds) {
  state.elapsed = seconds
}

/**
 * Debug shortcut: sends every card home and declares the game won, leaving it unstarted so it
 * never reaches the statistics.
 * @param {CruelState} state
 */
export function forceWin(state) {
  const cards = [...state.foundations, ...state.tableau].flat()
  state.foundations = FOUNDATION_SUITS.map((suit) =>
    cards.filter((card) => card.suit === suit).sort((a, b) => a.rank - b.rank),
  )
  state.tableau = TABLEAU_IDS.map(() => [])
  state.score = 0
  state.elapsed = 0
  state.moves = 0
  state.history = []
  state.started = false
  state.status = 'won'
}
