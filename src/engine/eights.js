/**
 * Crazy Eights: you against three computer players.
 *
 * - Everyone is dealt five cards and one is turned up to start the discard pile. An eight is
 *   never the first card up; it goes to the bottom of the stock and the next is turned instead.
 * - Each player in turn puts down a card of the same suit or rank as the last one. An eight can
 *   go on anything, and whoever plays it names the suit to follow.
 * - Anyone with nothing to play draws until they can, three cards at the most, then passes.
 * - When the stock runs out the discards are shuffled to make another, all but the top one.
 * - The first to be rid of their cards scores what the others are left holding: 50 for an eight,
 *   10 for a King, Queen or Jack, and the number on anything else. If nobody can go on, the
 *   lightest hand scores what each of the others holds over it.
 * - The first to 200 wins, going by the highest score.
 *
 * Seats are numbered clockwise from the player, as in Hearts. The computer players are in
 * `eights-players.js`.
 *
 * There is no undo: taking back a card would mean having seen what the others did about it.
 */
import { SUITS, createDeck } from './deck.js'
import { chooseCard, chooseSuit } from './eights-players.js'
import { createRng, randomGameNumber, shuffle } from './rng.js'

/** @typedef {import('./deck.js').Card} Card */
/** @typedef {import('./deck.js').Suit} Suit */

/**
 * - `playing`: somebody is to play, draw or pass
 * - `choosing`: the player has put down an eight and is naming a suit
 * - `over`: the hand is finished, and everybody's cards are being shown
 * - `scored`: its points are on the score sheet
 * @typedef {'playing'|'choosing'|'over'|'scored'} Phase
 */

/**
 * @typedef {object} EightsState
 * @property {number} gameNumber
 * @property {boolean} timed
 * @property {number} round how many hands have been finished with, which decides who starts
 * @property {Phase} phase
 * @property {Card[][]} hands by seat
 * @property {Card[]} stock face down; the last is the top
 * @property {Card[]} waste the discards; the last is the one to match
 * @property {Suit|null} called the suit to follow when an eight is on top. While the player is
 *   choosing, still the one before, in case they take the eight back
 * @property {number} turn the seat to play
 * @property {string[]} drawn ids of the cards drawn this turn
 * @property {number} shuffles how many times the discards have been turned into stock this hand
 * @property {number[][]} sheet the points of each finished hand, by seat
 * @property {number} score the player's points so far
 * @property {number} elapsed
 * @property {number} moves
 * @property {never[]} history always empty; there is no undo
 * @property {'playing'|'won'|'lost'} status
 * @property {boolean} started
 */

export const SEATS = 4
export const DEAL_SIZE = 5
export const DRAW_LIMIT = 3
export const GAME_OVER_AT = 200
export const EIGHT = 8

/** @param {Card} card */
export const isEight = (card) => card.rank === EIGHT

/** What a card left in the hand is worth to whoever goes out. @param {Card} card */
export const pointsOf = (card) => (isEight(card) ? 50 : Math.min(card.rank, 10))

/** @param {Card[]} cards */
export const pointsIn = (cards) => cards.reduce((sum, card) => sum + pointsOf(card), 0)

/** The player's hand is kept in suits, black and red in turn, with the eights at the end. */
const HAND_SUITS = /** @type {Suit[]} */ (['C', 'D', 'S', 'H'])

/** @param {Card[]} hand */
const sortHand = (hand) =>
  hand.sort(
    (a, b) =>
      Number(isEight(a)) - Number(isEight(b)) ||
      HAND_SUITS.indexOf(a.suit) - HAND_SUITS.indexOf(b.suit) ||
      a.rank - b.rank,
  )

/** @template T @param {(seat: number) => T} make */
const perSeat = (make) => Array.from({ length: SEATS }, (_, seat) => make(seat))

/**
 * Deals the state's current round. The cards come from the game number and the round, so a
 * numbered game always deals the same series of hands.
 * @param {EightsState} state
 */
function dealRound(state) {
  const deck = shuffle(createDeck(), createRng(state.gameNumber + state.round * 1000003))
  state.hands = perSeat(() => deck.splice(0, DEAL_SIZE))
  for (const card of state.hands[0]) card.faceUp = true
  sortHand(state.hands[0])
  while (isEight(deck[deck.length - 1])) deck.unshift(/** @type {Card} */ (deck.pop()))
  const first = /** @type {Card} */ (deck.pop())
  first.faceUp = true
  state.waste = [first]
  state.stock = deck
  state.called = null
  state.drawn = []
  state.shuffles = 0
  state.turn = state.round % SEATS
  state.phase = 'playing'
}

/**
 * @param {{ gameNumber?: number, timed?: boolean }} [options]
 * @returns {EightsState}
 */
export function createEights(options = {}) {
  /** @type {EightsState} */
  const state = {
    gameNumber: options.gameNumber ?? randomGameNumber(),
    timed: options.timed ?? false,
    round: 0,
    phase: 'playing',
    hands: [],
    stock: [],
    waste: [],
    called: null,
    turn: 0,
    drawn: [],
    shuffles: 0,
    sheet: [],
    score: 0,
    elapsed: 0,
    moves: 0,
    history: [],
    status: 'playing',
    started: false,
  }
  dealRound(state)
  return state
}

// --- what may be done --------------------------------------------------------------------

/** @param {EightsState} state */
export const topCard = (state) => state.waste[state.waste.length - 1]

/** The suit to follow. @param {EightsState} state @returns {Suit} */
export const suitToFollow = (state) => state.called ?? topCard(state).suit

/** @param {EightsState} state @param {Card} card */
const matches = (state, card) =>
  isEight(card) || card.suit === suitToFollow(state) || card.rank === topCard(state).rank

/**
 * The cards a seat may play now, whether or not it is its turn.
 * @param {EightsState} state
 * @param {number} seat
 */
export const legalCards = (state, seat) => state.hands[seat].filter((card) => matches(state, card))

/** Whether there is a card to draw, if need be by shuffling the discards. @param {EightsState} state */
const cardsToDraw = (state) => state.stock.length > 0 || state.waste.length > 1

/** Whether the seat to play has to draw. @param {EightsState} state */
const mustDraw = (state) =>
  legalCards(state, state.turn).length === 0 && state.drawn.length < DRAW_LIMIT && cardsToDraw(state)

/** @param {EightsState} state */
const playersTurn = (state) => state.status === 'playing' && state.phase === 'playing' && state.turn === 0

/** Whether the player may play a card now. @param {EightsState} state @param {string} cardId */
export const canPlay = (state, cardId) =>
  playersTurn(state) && legalCards(state, 0).some((card) => card.id === cardId)

/** @param {EightsState} state */
export const canDraw = (state) => playersTurn(state) && mustDraw(state)

const SUIT_WORDS = { S: 'Spade', H: 'Heart', C: 'Club', D: 'Diamond' }
/** @type {Record<number, string>} */
const RANK_WORDS = { 1: 'an Ace', 11: 'a Jack', 12: 'a Queen', 13: 'a King' }

/** What can go on the discard pile, in words. @param {EightsState} state */
export function wanted(state) {
  const suit = `a ${SUIT_WORDS[suitToFollow(state)]}`
  const { rank } = topCard(state)
  return rank === EIGHT ? `${suit} or an 8` : `${suit}, ${RANK_WORDS[rank] ?? `a ${rank}`} or an 8`
}

/**
 * Why the player may not play a card.
 * @param {EightsState} state
 * @param {string} cardId
 * @returns {string|null}
 */
export function refusal(state, cardId) {
  if (state.status !== 'playing' || state.phase !== 'playing' || canPlay(state, cardId)) return null
  if (state.turn !== 0) return 'It is not your turn yet.'
  return canDraw(state) ? 'You have nothing to play. Click the stock to draw.' : `Play ${wanted(state)}.`
}

/** Why the player may not draw. @param {EightsState} state @returns {string|null} */
export function drawRefusal(state) {
  if (state.status !== 'playing' || state.phase !== 'playing' || canDraw(state)) return null
  if (state.turn !== 0) return 'It is not your turn yet.'
  if (legalCards(state, 0).length > 0) return `You can only draw when you have nothing to play. Play ${wanted(state)}.`
  return 'You cannot draw any more.'
}

// --- playing -----------------------------------------------------------------------------

/** @param {EightsState} state */
function endTurn(state) {
  state.turn = (state.turn + 1) % SEATS
  state.drawn = []
}

/** Shows everybody's cards at the end of a hand. @param {EightsState} state */
function endHand(state) {
  state.phase = 'over'
  state.drawn = []
  for (const card of state.hands.flat()) card.faceUp = true
}

/** @param {EightsState} state @param {Card} card */
function discard(state, card) {
  state.hands[state.turn] = state.hands[state.turn].filter((held) => held !== card)
  card.faceUp = true
  state.waste.push(card)
}

/**
 * Finishes playing the card on top of the discards.
 * @param {EightsState} state
 * @param {Suit|null} suit the one named, for an eight
 */
function settleCard(state, suit) {
  state.called = suit
  if (state.hands[state.turn].length === 0) endHand(state)
  else endTurn(state)
}

/**
 * Plays one of the player's cards. An eight then waits for {@link callSuit}, unless it was the
 * last card they had.
 * @param {EightsState} state
 * @param {string} cardId
 */
export function play(state, cardId) {
  if (!canPlay(state, cardId)) return false
  const card = /** @type {Card} */ (state.hands[0].find((held) => held.id === cardId))
  discard(state, card)
  if (isEight(card) && state.hands[0].length > 0) {
    state.phase = 'choosing'
    return true
  }
  settleCard(state, isEight(card) ? card.suit : null)
  state.moves++
  state.started = true
  return true
}

/** Names the suit to follow the player's eight. @param {EightsState} state @param {Suit} suit */
export function callSuit(state, suit) {
  if (state.phase !== 'choosing' || !SUITS.includes(suit)) return false
  state.phase = 'playing'
  settleCard(state, suit)
  state.moves++
  state.started = true
  return true
}

/** Takes back an eight no suit has been named for. @param {EightsState} state */
export function takeBack(state) {
  if (state.phase !== 'choosing') return false
  state.hands[0].push(/** @type {Card} */ (state.waste.pop()))
  sortHand(state.hands[0])
  state.phase = 'playing'
  return true
}

/**
 * Turns the discards, but for the top one, into a new stock. The shuffle comes from the game
 * number like the deal does, so a game played the same way goes the same way.
 * @param {EightsState} state
 */
function reshuffle(state) {
  const top = /** @type {Card} */ (state.waste.pop())
  state.shuffles++
  const seed = state.gameNumber + state.round * 1000003 + state.shuffles * 500009
  state.stock = shuffle(state.waste, createRng(seed))
  for (const card of state.stock) card.faceUp = false
  state.waste = [top]
}

/** Draws for the seat to play. @param {EightsState} state */
function drawCard(state) {
  if (state.stock.length === 0) reshuffle(state)
  const card = /** @type {Card} */ (state.stock.pop())
  state.hands[state.turn].push(card)
  state.drawn = [...state.drawn, card.id]
  if (state.turn === 0) {
    card.faceUp = true
    sortHand(state.hands[0])
  }
  return card
}

/** Draws a card for the player. @param {EightsState} state */
export function draw(state) {
  if (!canDraw(state)) return false
  drawCard(state)
  state.moves++
  state.started = true
  return true
}

/** Whether nobody can play and there is nothing to draw. @param {EightsState} state */
const isBlocked = (state) =>
  !cardsToDraw(state) && state.hands.every((_, seat) => legalCards(state, seat).length === 0)

// --- the table ---------------------------------------------------------------------------

/**
 * What each seat scores for a finished hand.
 * @param {Card[][]} hands
 */
export function roundPoints(hands) {
  const held = hands.map(pointsIn)
  // Nobody has cards worth nothing, so whoever went out is the lowest.
  const lowest = Math.min(...held)
  const over = held.reduce((sum, points) => sum + points - lowest, 0)
  return held.map((points) => (points === lowest ? over : 0))
}

/** @param {Pick<EightsState, 'sheet'>} state @returns {number[]} every seat's score so far */
export const totals = (state) => perSeat((seat) => state.sheet.reduce((sum, points) => sum + points[seat], 0))

/**
 * What the table does next without the player choosing it, or `null` when it is their move. A
 * player who has drawn all they may and still cannot play passes by themselves.
 * @param {EightsState} state
 * @returns {'play'|'draw'|'pass'|'score'|null}
 */
export function pending(state) {
  if (state.status !== 'playing') return null
  if (state.phase === 'over') return 'score'
  if (state.phase !== 'playing') return null
  if (legalCards(state, state.turn).length > 0) return state.turn === 0 ? null : 'play'
  if (mustDraw(state)) return state.turn === 0 ? null : 'draw'
  return 'pass'
}

/**
 * Does it.
 * @param {EightsState} state
 * @returns {{ seat: number, did: 'play'|'draw'|'pass'|'score', card?: Card, suit?: Suit|null }|null}
 *   who did what; only a card played is named, along with any suit called
 */
export function advance(state) {
  const did = pending(state)
  if (!did) return null
  const seat = state.turn
  if (did === 'score') {
    state.sheet.push(roundPoints(state.hands))
    state.score = totals(state)[0]
    state.phase = 'scored'
  } else if (did === 'draw') drawCard(state)
  else if (did === 'pass') {
    if (isBlocked(state)) endHand(state)
    else endTurn(state)
  } else {
    const card = chooseCard(state, seat)
    discard(state, card)
    const suit = isEight(card) ? chooseSuit(state.hands[seat], card.suit) : null
    const last = state.hands[seat].length === 0
    settleCard(state, suit)
    return { seat, did, card, suit: last ? null : suit }
  }
  return { seat, did }
}

/**
 * Moves on from a finished hand: to the next deal, or to the end of the game.
 * @param {EightsState} state
 */
export function nextRound(state) {
  if (state.phase !== 'scored' || state.status !== 'playing') return false
  const scores = totals(state)
  const highest = Math.max(...scores)
  if (highest >= GAME_OVER_AT) {
    // Sharing the highest score is still winning.
    state.status = scores[0] === highest ? 'won' : 'lost'
    for (const card of [...state.stock, ...state.waste]) card.faceUp = true
    return true
  }
  state.round++
  dealRound(state)
  return true
}

/** @param {EightsState} state @param {number} seconds */
export function setElapsed(state, seconds) {
  state.elapsed = seconds
}

/**
 * Debug shortcut: ends the game as a win, leaving it unstarted so it never reaches the
 * statistics.
 * @param {EightsState} state
 */
export function forceWin(state) {
  const cards = [...state.hands.flat(), ...state.stock, ...state.waste]
  for (const card of cards) card.faceUp = true
  state.hands = perSeat(() => [])
  state.stock = []
  state.waste = cards
  state.called = null
  state.drawn = []
  state.sheet = []
  state.score = 0
  state.elapsed = 0
  state.moves = 0
  state.started = false
  state.phase = 'scored'
  state.status = 'won'
}
