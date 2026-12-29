/**
 * Hearts, as The Microsoft Hearts Network played it: you against three computer players.
 *
 * - Everyone is dealt 13 cards and passes three on: to the left, then the right, then across the
 *   table, and every fourth hand not at all.
 * - The 2 of Clubs leads the first trick. Everyone follows suit if they can, and the highest card
 *   of the suit led takes the trick and leads the next.
 * - No Heart or Queen of Spades may be played on the first trick, nor a Heart led until one has
 *   been played, unless there is nothing else to play.
 * - Each Heart taken costs a point and the Queen of Spades 13. Taking all of them -- shooting the
 *   moon -- costs everybody else 26 instead.
 * - The game ends once anyone reaches 100, and the lowest score wins.
 *
 * Seats are numbered clockwise from the player: 0 at the bottom, 1 on the left, 2 across the
 * table and 3 on the right. The computer players are in `hearts-players.js`.
 *
 * There is no undo: taking back a card would mean having seen what the others did about it.
 */
import { ACE, createDeck } from './deck.js'
import { chooseCard, choosePass } from './hearts-players.js'
import { createRng, randomGameNumber, shuffle } from './rng.js'

/** @typedef {import('./deck.js').Card} Card */
/** @typedef {import('./deck.js').Suit} Suit */

/**
 * - `passing`: the player is choosing three cards
 * - `received`: the cards passed to the player are being shown, until they say to go on
 * - `playing`: tricks are being played
 * - `scored`: the hand is over and its points are on the score sheet
 * @typedef {'passing'|'received'|'playing'|'scored'} Phase
 */

/**
 * @typedef {object} HeartsState
 * @property {number} gameNumber
 * @property {boolean} timed
 * @property {number} round how many hands have been finished with, which decides the passing
 * @property {Phase} phase
 * @property {Card[][]} hands by seat
 * @property {Card[][]} trick by seat, each empty or holding the card played
 * @property {Card[][]} taken by seat, the cards of the tricks each has won, face down
 * @property {number} leader the seat that led, or will lead, the trick
 * @property {number} turn the seat to play
 * @property {boolean} broken whether a Heart has been played this hand
 * @property {string[]} marked card ids: those chosen to pass, or those just received
 * @property {number[][]} sheet the points of each finished hand, by seat
 * @property {number} score the player's points so far
 * @property {number} elapsed
 * @property {number} moves
 * @property {never[]} history always empty; there is no undo
 * @property {'playing'|'won'|'lost'} status
 * @property {boolean} started
 */

export const SEATS = 4
export const HAND_SIZE = 13
export const PASS_SIZE = 3
export const GAME_OVER_AT = 100
export const MOON = 26

/** How far clockwise cards are passed, hand by hand: left, right, across, and not at all. */
const PASSES = [1, 3, 2, 0]

/** @param {Pick<HeartsState, 'round'>} state */
export const passOffset = (state) => PASSES[state.round % PASSES.length]

/** Aces are high. @param {Card} card */
export const strength = (card) => (card.rank === ACE ? 14 : card.rank)

/** @param {Card} card */
export const pointsOf = (card) => (card.suit === 'H' ? 1 : card.id === 'QS' ? 13 : 0)

/** @param {Card[]} cards */
export const pointsIn = (cards) => cards.reduce((sum, card) => sum + pointsOf(card), 0)

/** The player's hand is kept in suits, black and red in turn. */
const HAND_SUITS = /** @type {Suit[]} */ (['C', 'D', 'S', 'H'])

/** @param {Card[]} hand */
const sortHand = (hand) =>
  hand.sort((a, b) => HAND_SUITS.indexOf(a.suit) - HAND_SUITS.indexOf(b.suit) || strength(a) - strength(b))

/** @template T @param {(seat: number) => T} make */
const perSeat = (make) => Array.from({ length: SEATS }, (_, seat) => make(seat))

/**
 * Deals the state's current round. The cards come from the game number and the round, so a
 * numbered game always deals the same series of hands.
 * @param {HeartsState} state
 */
function dealRound(state) {
  const deck = shuffle(createDeck(), createRng(state.gameNumber + state.round * 1000003))
  state.hands = perSeat((seat) => deck.slice(seat * HAND_SIZE, (seat + 1) * HAND_SIZE))
  for (const card of state.hands[0]) card.faceUp = true
  sortHand(state.hands[0])
  state.trick = perSeat(() => [])
  state.taken = perSeat(() => [])
  state.broken = false
  state.marked = []
  if (passOffset(state) === 0) startPlay(state)
  else state.phase = 'passing'
}

/** Hands the lead to whoever holds the 2 of Clubs. @param {HeartsState} state */
function startPlay(state) {
  state.phase = 'playing'
  state.marked = []
  state.leader = state.hands.findIndex((hand) => hand.some((card) => card.id === '2C'))
  state.turn = state.leader
}

/**
 * @param {{ gameNumber?: number, timed?: boolean }} [options]
 * @returns {HeartsState}
 */
export function createHearts(options = {}) {
  /** @type {HeartsState} */
  const state = {
    gameNumber: options.gameNumber ?? randomGameNumber(),
    timed: options.timed ?? false,
    round: 0,
    phase: 'passing',
    hands: [],
    trick: [],
    taken: [],
    leader: 0,
    turn: 0,
    broken: false,
    marked: [],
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

// --- passing -----------------------------------------------------------------------------

/**
 * Chooses a card to pass, or puts it back.
 * @param {HeartsState} state
 * @param {string} cardId
 */
export function toggleMark(state, cardId) {
  if (state.phase !== 'passing' || !state.hands[0].some((card) => card.id === cardId)) return false
  if (state.marked.includes(cardId)) state.marked = state.marked.filter((id) => id !== cardId)
  else if (state.marked.length < PASS_SIZE) state.marked = [...state.marked, cardId]
  else return false
  return true
}

/** @param {HeartsState} state */
export const canPass = (state) => state.phase === 'passing' && state.marked.length === PASS_SIZE

/**
 * Passes everybody's three cards at once, the computer players choosing theirs from the hands
 * they were dealt.
 * @param {HeartsState} state
 */
export function pass(state) {
  if (!canPass(state)) return false
  const offset = passOffset(state)
  const passed = state.hands.map((hand, seat) => {
    const ids = seat === 0 ? state.marked : choosePass(hand).map((card) => card.id)
    return hand.filter((card) => ids.includes(card.id))
  })
  state.hands = state.hands.map((hand, seat) => [
    ...hand.filter((card) => !passed[seat].includes(card)),
    ...passed[(seat - offset + SEATS) % SEATS],
  ])
  state.hands.forEach((hand, seat) => {
    for (const card of hand) card.faceUp = seat === 0
  })
  sortHand(state.hands[0])
  state.marked = passed[(SEATS - offset) % SEATS].map((card) => card.id)
  state.phase = 'received'
  state.started = true
  return true
}

/** The player has seen the cards passed to them. @param {HeartsState} state */
export function accept(state) {
  if (state.phase !== 'received') return false
  startPlay(state)
  return true
}

// --- tricks ------------------------------------------------------------------------------

/** @param {HeartsState} state */
export const trickFull = (state) => state.trick.every((pile) => pile.length > 0)

/** @param {HeartsState} state */
const isFirstTrick = (state) => state.taken.every((cards) => cards.length === 0)

/** @param {HeartsState} state @returns {Suit|null} */
export const suitLed = (state) => state.trick[state.leader][0]?.suit ?? null

/**
 * The cards a seat may play now, whether or not it is its turn.
 * @param {HeartsState} state
 * @param {number} seat
 * @returns {Card[]}
 */
export function legalCards(state, seat) {
  const hand = state.hands[seat]
  /** @param {Card[]} cards */
  const orAnything = (cards) => (cards.length > 0 ? cards : hand)
  const led = suitLed(state)
  if (!led) {
    if (isFirstTrick(state)) return hand.filter((card) => card.id === '2C')
    return state.broken ? hand : orAnything(hand.filter((card) => card.suit !== 'H'))
  }
  const following = hand.filter((card) => card.suit === led)
  if (following.length > 0) return following
  return isFirstTrick(state) ? orAnything(hand.filter((card) => pointsOf(card) === 0)) : hand
}

/** Whether the player may play a card now. @param {HeartsState} state @param {string} cardId */
export function canPlay(state, cardId) {
  return (
    state.status === 'playing' &&
    state.phase === 'playing' &&
    state.turn === 0 &&
    !trickFull(state) &&
    legalCards(state, 0).some((card) => card.id === cardId)
  )
}

const SUIT_WORDS = { S: 'Spade', H: 'Heart', C: 'Club', D: 'Diamond' }

/**
 * Why the player may not play a card, or choose it to pass.
 * @param {HeartsState} state
 * @param {string} cardId
 * @returns {string|null}
 */
export function refusal(state, cardId) {
  if (state.status !== 'playing') return null
  if (state.phase === 'passing') {
    if (state.marked.length < PASS_SIZE || state.marked.includes(cardId)) return null
    return 'You have chosen three cards. Put one back first.'
  }
  if (state.phase !== 'playing' || canPlay(state, cardId)) return null
  if (state.turn !== 0 || trickFull(state)) return 'It is not your turn yet.'
  const led = suitLed(state)
  if (!led) {
    return isFirstTrick(state) ? 'You must lead the 2 of Clubs.' : 'You cannot lead a Heart until one has been played.'
  }
  if (state.hands[0].some((card) => card.suit === led)) return `You must follow suit. Play a ${SUIT_WORDS[led]}.`
  return 'No Hearts or Queen of Spades on the first trick.'
}

/** @param {HeartsState} state @param {number} seat @param {Card} card */
function playCard(state, seat, card) {
  state.hands[seat] = state.hands[seat].filter((held) => held !== card)
  card.faceUp = true
  state.trick[seat] = [card]
  if (card.suit === 'H') state.broken = true
  state.turn = (seat + 1) % SEATS
}

/**
 * Plays one of the player's cards.
 * @param {HeartsState} state
 * @param {string} cardId
 */
export function play(state, cardId) {
  if (!canPlay(state, cardId)) return false
  playCard(state, 0, /** @type {Card} */ (state.hands[0].find((card) => card.id === cardId)))
  state.moves++
  state.started = true
  return true
}

/** The seat whose card is taking the trick as it stands. @param {HeartsState} state */
export function trickWinner(state) {
  const led = suitLed(state)
  let winner = state.leader
  state.trick.forEach(([card], seat) => {
    if (card && card.suit === led && strength(card) > strength(state.trick[winner][0])) winner = seat
  })
  return winner
}

/**
 * What each seat's cards cost it, the moon included.
 * @param {Card[][]} taken
 */
export function roundPoints(taken) {
  const points = taken.map(pointsIn)
  const shooter = points.indexOf(MOON)
  return shooter === -1 ? points : points.map((_, seat) => (seat === shooter ? 0 : MOON))
}

/** @param {Pick<HeartsState, 'sheet'>} state @returns {number[]} every seat's score so far */
export const totals = (state) =>
  perSeat((seat) => state.sheet.reduce((sum, points) => sum + points[seat], 0))

/** Clears a full trick away to whoever won it. @param {HeartsState} state */
function collect(state) {
  const winner = trickWinner(state)
  const cards = state.trick.flat()
  for (const card of cards) card.faceUp = false
  state.taken[winner].push(...cards)
  state.trick = perSeat(() => [])
  state.leader = winner
  state.turn = winner
  if (state.hands.every((hand) => hand.length === 0)) {
    state.sheet.push(roundPoints(state.taken))
    state.score = totals(state)[0]
    state.phase = 'scored'
  }
  return winner
}

/**
 * What the table does next without the player: `collect` a finished trick, `play` a computer
 * player's card, or nothing, when it is the player's move.
 * @param {HeartsState} state
 * @returns {'collect'|'play'|null}
 */
export function pending(state) {
  if (state.status !== 'playing' || state.phase !== 'playing') return null
  if (trickFull(state)) return 'collect'
  return state.turn === 0 ? null : 'play'
}

/**
 * Does it.
 * @param {HeartsState} state
 * @returns {{ seat: number, card?: Card }|null} who played what, or who took the trick
 */
export function advance(state) {
  const next = pending(state)
  if (!next) return null
  if (next === 'collect') return { seat: collect(state) }
  const seat = state.turn
  const card = chooseCard(state, seat)
  playCard(state, seat, card)
  return { seat, card }
}

/**
 * Moves on from a finished hand: to the next deal, or to the end of the game.
 * @param {HeartsState} state
 */
export function nextRound(state) {
  if (state.phase !== 'scored' || state.status !== 'playing') return false
  const scores = totals(state)
  if (Math.max(...scores) >= GAME_OVER_AT) {
    // Sharing the lowest score is still winning.
    state.status = scores[0] === Math.min(...scores) ? 'won' : 'lost'
    for (const card of state.taken.flat()) card.faceUp = true
    return true
  }
  state.round++
  dealRound(state)
  return true
}

/** @param {HeartsState} state @param {number} seconds */
export function setElapsed(state, seconds) {
  state.elapsed = seconds
}

/**
 * Debug shortcut: ends the game as a win, leaving it unstarted so it never reaches the
 * statistics.
 * @param {HeartsState} state
 */
export function forceWin(state) {
  const cards = [...state.hands, ...state.trick, ...state.taken].flat()
  for (const card of cards) card.faceUp = true
  state.hands = perSeat(() => [])
  state.trick = perSeat(() => [])
  state.taken = perSeat((seat) => (seat === 0 ? cards : []))
  state.marked = []
  state.sheet = []
  state.score = 0
  state.elapsed = 0
  state.moves = 0
  state.started = false
  state.phase = 'scored'
  state.status = 'won'
}
