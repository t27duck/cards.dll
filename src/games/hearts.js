/**
 * Hearts, presented to the app as a {@link Variant}. The rules are in `src/engine/hearts.js` and
 * the computer players in `src/engine/hearts-players.js`.
 *
 * Each place in the player's hand is a pile of its own, `t0` to `t12`, holding one card. That
 * lets the board, the pointer and the keyboard treat the hand as they do any row of cards. The
 * other hands are a pile apiece, `o1` to `o3`; `p<seat>` is the card a seat has played to the
 * trick and `w<seat>` the cards it has won, which are kept off the edge of the board.
 */
import {
  HAND_SIZE,
  MOON,
  accept,
  advance,
  canPass,
  canPlay,
  createHearts,
  forceWin,
  legalCards,
  nextRound,
  pass,
  passOffset,
  pending,
  play,
  pointsIn,
  refusal,
  setElapsed,
  toggleMark,
  totals,
} from '../engine/hearts.js'
import { deserializeHearts, serializeHearts } from '../engine/hearts-serialize.js'
import { CARD_RATIO } from '../ui/layout.js'
import { cardName } from '../ui/assets.js'
import { field, fieldset } from '../ui/dialogs.js'
import { heartsHelp } from '../help/hearts.js'
import { gatheredCascade, gatheredOffsets, gatheredOrder, withGatherPiles } from './gather.js'

/** @typedef {import('./variant.js').Variant} Variant */
/** @typedef {import('./variant.js').PileKind} PileKind */
/** @typedef {import('../engine/hearts.js').HeartsState} HeartsState */
/** @typedef {import('../ui/layout.js').Layout} Layout */

/** By seat, clockwise from the player. The names are the ones Windows gave them. */
export const PLAYERS = ['You', 'Pauline', 'Michele', 'Ben']

const HAND_IDS = Array.from({ length: HAND_SIZE }, (_, index) => `t${index}`)
const OTHER_IDS = ['o1', 'o2', 'o3']
// Stacked so that every card's left-hand corner, with its rank and suit, stays in sight.
const TRICK_IDS = ['p1', 'p2', 'p0', 'p3']
const TAKEN_IDS = ['w0', 'w1', 'w2', 'w3']

/** Milliseconds a computer player takes over a card, and a full trick is left on the table. */
const SPEEDS = {
  slow: { play: 1000, collect: 1800 },
  normal: { play: 550, collect: 1100 },
  fast: { play: 200, collect: 600 },
}
/** @typedef {keyof typeof SPEEDS} Speed */

/** @param {string} speed @returns {Speed} */
const speedOf = (speed) => (speed in SPEEDS ? /** @type {Speed} */ (speed) : 'normal')

/** @param {string} pileId @returns {PileKind} */
function pileKind(pileId) {
  if (pileId === 'stock') return 'stock'
  if (HAND_IDS.includes(pileId) || OTHER_IDS.includes(pileId)) return 'hand'
  if (TRICK_IDS.includes(pileId)) return 'trick'
  if (TAKEN_IDS.includes(pileId)) return 'taken'
  throw new Error(`unknown pile id: ${pileId}`)
}

/** @param {HeartsState} state @param {string} pileId */
function getPile(state, pileId) {
  const kind = pileKind(pileId)
  const index = Number(pileId.slice(1))
  if (kind === 'stock') return []
  if (kind === 'trick') return state.trick[index]
  if (kind === 'taken') return state.taken[index]
  return pileId[0] === 't' ? state.hands[0].slice(index, index + 1) : state.hands[index]
}

/** The card at a place in the player's hand. @param {HeartsState} state @param {string} pileId */
const heldCard = (state, pileId) =>
  pileId[0] === 't' ? /** @type {string|undefined} */ (getPile(state, pileId)[0]?.id) : undefined

// --- the board ---------------------------------------------------------------------------

/** All as fractions of the card width or height, as in `layout.js`. */
const PAD = 0.08 // around the edge, of card height
const NAME_H = 0.2 // a player's name, of card height
const RAISE = 0.18 // how far a chosen card stands up out of the hand, of card height
const TRICK_Y = 0.38 // from the middle of the trick to the middle of a card, of card height
const TRICK_X = 0.75 // the same across, of card width, at the least
const TRICK_X_MAX = 1.05 // and at the most
const HAND_STEP = 0.4 // between the cards of the player's hand, of card width, at the most
const OTHER_STEP = 0.2 // between the cards of the others' hands, of card height or width
const SHORT_BOARD = 420 // below this many pixels the hand opposite is slid part way off the top
const SHORT_SHOWS = 0.4 // leaving this much of it, of card height
const MAX_CARD_W = 150
const MIN_CARD_W = 26

/**
 * The player's hand along the bottom, the others' down each side and across the top, and the
 * trick in the middle, each card in front of whoever played it.
 * @param {number} width
 * @param {number} height
 * @param {HeartsState} state
 * @returns {Layout}
 */
export function heartsLayout(width, height, state) {
  const northShows = height < SHORT_BOARD ? SHORT_SHOWS : 1
  const tall = PAD + northShows + NAME_H + (1 + 2 * TRICK_Y) + PAD + Math.max(NAME_H, RAISE) + 1 + PAD
  const byHeight = height / (CARD_RATIO * tall)
  // Two side hands, with the trick between them.
  const byWidth = width / (2 + (1 + 2 * TRICK_X) + 0.4)

  const cardW = Math.max(MIN_CARD_W, Math.min(byWidth, byHeight, MAX_CARD_W))
  const cardH = cardW * CARD_RATIO
  const pad = cardH * PAD
  const nameH = cardH * NAME_H
  const middle = width / 2

  /** @type {Record<string, { x: number, y: number }>} */
  const piles = {}

  // The player's hand, centred whatever its size.
  const southY = height - pad - cardH
  const handStep = Math.min(cardW * HAND_STEP, (width - 2 * pad - cardW) / (HAND_SIZE - 1))
  const handWidth = (/** @type {number} */ count) => cardW + Math.max(0, count - 1) * handStep
  const handX = middle - handWidth(state.hands[0].length) / 2
  HAND_IDS.forEach((id, index) => {
    piles[id] = { x: handX + index * handStep, y: southY }
  })

  // Across the table, between the two side hands.
  const northY = northShows === 1 ? pad : -cardH * (1 - northShows)
  const northBottom = northY + cardH
  const acrossStep = Math.min(cardW * OTHER_STEP, (width - 4 * cardW) / (HAND_SIZE - 1))
  const acrossWidth = cardW + Math.max(0, state.hands[2].length - 1) * acrossStep
  piles.o2 = { x: middle - acrossWidth / 2, y: northY }

  // Down the sides, each hand centred on the room there is, with its owner's name underneath.
  const sideBottom = southY - cardH * Math.max(NAME_H, RAISE) - nameH - pad
  const sideTop = pad
  const downStep = Math.min(cardH * OTHER_STEP, (sideBottom - sideTop - cardH) / (HAND_SIZE - 1))
  const downHeight = (/** @type {number} */ count) => cardH + Math.max(0, count - 1) * downStep
  const sideMiddle = (sideTop + sideBottom) / 2
  piles.o1 = { x: pad, y: sideMiddle - downHeight(state.hands[1].length) / 2 }
  piles.o3 = { x: width - pad - cardW, y: sideMiddle - downHeight(state.hands[3].length) / 2 }
  const sideNameY = sideMiddle + downHeight(HAND_SIZE) / 2

  // The trick, midway between the hand opposite and the player's.
  const top = northBottom + nameH
  const bottom = southY - cardH * Math.max(NAME_H, RAISE)
  const centre = (top + bottom) / 2 - cardH / 2
  const reach = Math.max(
    cardW * TRICK_X,
    Math.min(cardW * TRICK_X_MAX, middle - pad - cardW * 1.7),
  )
  piles.p0 = { x: middle - cardW / 2, y: centre + cardH * TRICK_Y }
  piles.p1 = { x: middle - cardW / 2 - reach, y: centre }
  piles.p2 = { x: middle - cardW / 2, y: centre - cardH * TRICK_Y }
  piles.p3 = { x: middle - cardW / 2 + reach, y: centre }

  // Won cards slide off the edge towards whoever won them.
  piles.w0 = { x: middle - cardW / 2, y: height + cardH / 2 }
  piles.w1 = { x: -cardW * 1.5, y: centre }
  piles.w2 = { x: middle - cardW / 2, y: -cardH * 1.5 }
  piles.w3 = { x: width + cardW / 2, y: centre }

  // The Pass and OK button, directly above the player's cards, with room for "Pass Across".
  const stockSize = { width: Math.max(110, cardW * 1.75), height: Math.max(32, cardH * 0.3) }
  piles.stock = { x: middle - stockSize.width / 2, y: bottom - stockSize.height - pad }

  const nameW = cardW * 2
  /** @type {Layout['labels']} */
  const labels = [
    { text: PLAYERS[0], x: middle - handWidth(HAND_SIZE) / 2, y: southY - nameH, width: nameW, height: nameH, align: 'left' },
    { text: PLAYERS[1], x: pad, y: sideNameY, width: nameW, height: nameH, align: 'left' },
    { text: PLAYERS[2], x: middle - nameW / 2, y: northBottom, width: nameW, height: nameH, align: 'center' },
    { text: PLAYERS[3], x: width - pad - nameW, y: sideNameY, width: nameW, height: nameH, align: 'right' },
  ]

  return {
    cardW,
    cardH,
    gapX: handStep - cardW,
    fanUp: downStep,
    fanDown: downStep,
    wasteFan: acrossStep,
    piles,
    stockSize,
    labels,
  }
}

// --- words -------------------------------------------------------------------------------

/** @param {HeartsState} state */
const passLabel = (state) => ({ 1: 'Pass Left', 2: 'Pass Across', 3: 'Pass Right' })[passOffset(state)] ?? ''

/** What the player is being asked for. @param {HeartsState} state */
function prompt(state) {
  if (state.status !== 'playing') return ''
  if (state.phase === 'passing') return `Choose three cards to pass to ${PLAYERS[passOffset(state)]}.`
  if (state.phase === 'received') return `${PLAYERS[4 - passOffset(state)]} passed you these. Press OK to play.`
  if (state.phase !== 'playing') return ''
  const next = pending(state)
  if (next === 'collect') return ''
  if (next === 'play') return `${PLAYERS[state.turn]} to play.`
  const [only, ...others] = legalCards(state, 0)
  if (only?.id === '2C' && others.length === 0) return 'You start. Play the 2 of Clubs.'
  return state.trick.flat().length === 0 ? 'You lead.' : 'Your turn.'
}

/** @param {number} seat @param {string} verb as others do it, such as `plays` @param {string} mine as you do */
const does = (seat, verb, mine) => `${PLAYERS[seat]} ${seat === 0 ? mine : verb}`

/** @param {number} count */
const pointsWord = (count) => `${count} ${count === 1 ? 'point' : 'points'}`

/** @type {Variant} */
export const hearts = {
  id: 'hearts',
  name: 'Hearts',
  title: 'Hearts',
  blurb: 'Hearts, against three computer players: take as few points as you can.',
  help: heartsHelp,

  deal: (settings, gameNumber) => createHearts({ gameNumber, timed: settings.timed }),
  dealSettings: ['timed'],
  rulesOf: (/** @type {HeartsState} */ state) => ({ timed: state.timed }),
  serialize: serializeHearts,
  deserialize: deserializeHearts,

  allCards: (/** @type {HeartsState} */ state) => [...state.hands, ...state.trick, ...state.taken].flat(),
  // The order cards are stacked in, moving or not: a card played goes over the hands, and one won
  // over everything. Lifting each as it moves would show it over the trick, then drop it under.
  pileIds: ['stock', ...HAND_IDS, ...OTHER_IDS, ...TRICK_IDS, ...TAKEN_IDS],
  steadyStack: true,
  dropTargetIds: ['p0'],
  getPile,
  pileKind,
  pileLabel(pileId, /** @type {HeartsState|undefined} */ state) {
    if (pileId === 'stock') return 'Button'
    const seat = Number(pileId.slice(1))
    if (pileId[0] === 'p') return seat === 0 ? 'your card in the trick' : `${PLAYERS[seat]}'s card in the trick`
    if (pileId[0] === 'w') return `Tricks won by ${PLAYERS[seat]}`
    if (pileId[0] === 'o') return `${PLAYERS[seat]}'s hand`
    if (!state || !state.marked.includes(heldCard(state, pileId) ?? '')) return 'your hand'
    return state.phase === 'passing' ? 'your hand, chosen to pass' : 'your hand, passed to you'
  },

  canTake(/** @type {HeartsState} */ state, fromId) {
    const id = heldCard(state, fromId)
    if (!id || state.status !== 'playing') return false
    if (state.phase === 'passing') return refusal(state, id) === null
    return canPlay(state, id)
  },
  canMove(/** @type {HeartsState} */ state, fromId, toId) {
    const id = heldCard(state, fromId)
    return toId === 'p0' && id !== undefined && canPlay(state, id)
  },
  move(/** @type {HeartsState} */ state, fromId, toId) {
    const id = heldCard(state, fromId)
    return toId === 'p0' && id !== undefined && play(state, id)
  },
  moveRefusal(/** @type {HeartsState} */ state, fromId) {
    const id = heldCard(state, fromId)
    return id ? refusal(state, id) : null
  },
  // One tap chooses a card to pass, or plays it.
  tapPlay(/** @type {HeartsState} */ state, pileId) {
    const id = heldCard(state, pileId)
    if (!id) return false
    return state.phase === 'passing' ? toggleMark(state, id) : play(state, id)
  },
  sendToFoundation: () => false,
  draw: (/** @type {HeartsState} */ state) => (state.phase === 'passing' ? pass(state) : accept(state)),
  drawRefusal: (/** @type {HeartsState} */ state) =>
    state.phase === 'passing' ? 'Choose three cards to pass first.' : null,
  stockButton(/** @type {HeartsState} */ state) {
    if (state.status !== 'playing') return null
    if (state.phase === 'passing') return { label: passLabel(state), disabled: !canPass(state) }
    return state.phase === 'received' ? { label: 'OK' } : null
  },
  stockMarker: () => null,
  undo: () => false,
  isStuck: () => false,
  setElapsed,
  forceWin,

  turns: {
    wait(/** @type {HeartsState} */ state, settings) {
      const next = pending(state)
      return next && SPEEDS[speedOf(settings.heartsSpeed)][next]
    },
    step(/** @type {HeartsState} */ state) {
      const cards = state.trick.flat()
      const done = advance(state)
      if (!done) return null
      if (done.card) return `${does(done.seat, 'plays', 'play')} the ${cardName(done.card)}`
      const points = pointsIn(cards)
      return `${does(done.seat, 'takes', 'take')} the trick${points ? `, ${pointsWord(points)}` : ''}`
    },
    prompt,
    sheetDue: (/** @type {HeartsState} */ state) => state.phase === 'scored' && state.status === 'playing',
    closeSheet: nextRound,
    sheet(/** @type {HeartsState} */ state) {
      const last = state.sheet[state.sheet.length - 1]
      const shooter = last && last.filter((points) => points === MOON).length === 3 ? last.indexOf(0) : -1
      return {
        players: PLAYERS,
        rounds: state.sheet,
        totals: totals(state),
        note: shooter === -1 ? null : `${does(shooter, 'shoots', 'shoot')} the moon!`,
      }
    },
  },

  computeLayout(width, height, /** @type {HeartsState} */ state) {
    const layout = heartsLayout(width, height, state)
    if (state.status !== 'won') return layout
    // Won, the pack is put away into four suit piles across the top for the cascade.
    return withGatherPiles({ ...layout, labels: [] }, width)
  },
  navigation: { getPile, topRow: [], columns: [], columnOf: {}, grid: [HAND_IDS], start: HAND_IDS[0] },
  navigationFor(/** @type {HeartsState} */ state) {
    const hand = HAND_IDS.slice(0, state.hands[0].length)
    const grid = [hand]
    if (hearts.stockButton?.(state)) grid.unshift(['stock'])
    // The trick can be read through from the keyboard, though nothing in it can be moved.
    else if (hand.length === 0 || state.trick.some((pile) => pile.length > 0)) grid.unshift(['p1', 'p2', 'p3', 'p0'])
    return { ...hearts.navigation, grid: grid.filter((row) => row.length > 0), start: hand[0] ?? 'p0' }
  },
  cardOffsets(layout, pileId, pile, /** @type {HeartsState} */ state) {
    if (state.status === 'won') return gatheredOffsets(layout, pileId, pile)
    if (pileId === 'o2') return pile.map((_, index) => ({ x: index * layout.wasteFan, y: 0 }))
    if (pileId[0] === 'o') return pile.map((_, index) => ({ x: 0, y: index * layout.fanDown }))
    if (pileId[0] === 't') {
      return pile.map((card) => ({ x: 0, y: state.marked.includes(card.id) ? -layout.cardH * RAISE : 0 }))
    }
    return pile.map(() => ({ x: 0, y: 0 }))
  },
  stackOrder: (/** @type {HeartsState} */ state) =>
    state.status === 'won' ? gatheredOrder(hearts.allCards(state)) : null,
  // The suit piles sit in the middle of the board, so the cards go either way at even odds.
  cascadeRightChance: 0.5,
  cascadeCards: (/** @type {HeartsState} */ state) => gatheredCascade(hearts.allCards(state)),

  scoreText: (/** @type {HeartsState} */ state) => `Score: ${state.score}`,
  winMessage: (/** @type {HeartsState} */ state) => `You win with ${pointsWord(state.score)}! Deal again?`,
  lossMessage(/** @type {HeartsState} */ state) {
    const scores = totals(state)
    const low = Math.min(...scores)
    const winners = PLAYERS.filter((_, seat) => scores[seat] === low)
    const names = winners.length > 1 ? `${winners.slice(0, -1).join(', ')} and ${winners.at(-1)} win` : `${winners[0]} wins`
    return `${names} with ${pointsWord(low)}. You have ${state.score}. Deal again?`
  },

  options: {
    build: (settings, common) => [
      fieldset('Speed of play', [
        field('radio', 'speed', 'Slow', speedOf(settings.heartsSpeed) === 'slow', 'slow'),
        field('radio', 'speed', 'Normal', speedOf(settings.heartsSpeed) === 'normal', 'normal'),
        field('radio', 'speed', 'Fast', speedOf(settings.heartsSpeed) === 'fast', 'fast'),
      ]),
      fieldset('Options', common),
    ],
    read: ({ radio }, settings) => ({ heartsSpeed: speedOf(radio('speed') ?? settings.heartsSpeed) }),
  },
}
