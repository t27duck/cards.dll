/**
 * Crazy Eights, presented to the app as a {@link Variant}. The rules are in
 * `src/engine/eights.js` and the computer players in `src/engine/eights-players.js`.
 *
 * As in Hearts, each place in the player's hand is a pile of its own holding one card, `t0` on.
 * A hand can grow without limit here, so there is a place for every card in the pack. The other
 * hands are a pile apiece, `o1` to `o3`.
 */
import {
  advance,
  callSuit,
  canPlay,
  createEights,
  draw,
  drawRefusal,
  forceWin,
  isEight,
  nextRound,
  pending,
  play,
  refusal,
  setElapsed,
  takeBack,
  topCard,
  totals,
  wanted,
} from '../engine/eights.js'
import { deserializeEights, serializeEights } from '../engine/eights-serialize.js'
import { SUITS, SUIT_NAMES } from '../engine/deck.js'
import { CARD_RATIO } from '../ui/layout.js'
import { cardName } from '../ui/assets.js'
import { fieldset } from '../ui/dialogs.js'
import { eightsHelp } from '../help/eights.js'
import { gatheredCascade, gatheredOffsets, gatheredOrder, withGatherPiles } from './gather.js'
import { PLAYERS, does, lossWords, pointsWord, speedFieldset, speedOf } from './players.js'

/** @typedef {import('./variant.js').PileKind} PileKind */
/** @typedef {import('./variant.js').Variant} Variant */
/** @typedef {import('../engine/deck.js').Suit} Suit */
/** @typedef {import('../engine/eights.js').EightsState} EightsState */
/** @typedef {import('../ui/layout.js').Layout} Layout */

const HAND_IDS = Array.from({ length: 52 }, (_, index) => `t${index}`)
const OTHER_IDS = ['o1', 'o2', 'o3']

/** Milliseconds the table takes over each thing it does. */
const SPEEDS = {
  slow: { play: 1200, draw: 600, pass: 1200, score: 2200 },
  normal: { play: 700, draw: 350, pass: 800, score: 1500 },
  fast: { play: 250, draw: 150, pass: 400, score: 700 },
}

/** The suits' own marks, asked for as text so no system draws them as emoji. */
const SUIT_MARKS = { S: '♠\uFE0E', H: '♥\uFE0E', C: '♣\uFE0E', D: '♦\uFE0E' }

/** @param {string} pileId @returns {PileKind} */
function pileKind(pileId) {
  if (pileId === 'stock' || pileId === 'waste') return pileId
  if (HAND_IDS.includes(pileId) || OTHER_IDS.includes(pileId)) return 'hand'
  throw new Error(`unknown pile id: ${pileId}`)
}

/** @param {EightsState} state @param {string} pileId */
function getPile(state, pileId) {
  const kind = pileKind(pileId)
  if (kind === 'stock') return state.stock
  if (kind === 'waste') return state.waste
  const index = Number(pileId.slice(1))
  return pileId[0] === 't' ? state.hands[0].slice(index, index + 1) : state.hands[index]
}

/** The card at a place in the player's hand. @param {EightsState} state @param {string} pileId */
const heldCard = (state, pileId) =>
  pileId[0] === 't' ? /** @type {string|undefined} */ (getPile(state, pileId)[0]?.id) : undefined

/** The suit an eight has called for, while it is still to be followed. @param {EightsState} state */
const calledSuit = (state) =>
  state.phase === 'playing' && state.status === 'playing' && isEight(topCard(state)) ? state.called : null

// --- the board ---------------------------------------------------------------------------

/** All as fractions of the card width or height, as in `layout.js`. */
const PAD = 0.08 // around the edge, of card height
const NAME_H = 0.2 // a player's name, of card height
const RAISE = 0.18 // how far a card just drawn stands up out of the hand, of card height
const CALL_H = 0.26 // the plaque with the suit called, of card height
const HAND_STEP = 0.4 // between the cards of the player's hand, of card width, at the most
const HAND_STEP_MIN = 0.24 // and the least before the hand takes a second row
const ROW_RISE = 0.45 // how much of the second row shows above the first, of card height
const LONG_HAND = 20 // a board that can show this many cards in a row never needs a second
const SIDE_ROOM = 13 // cards the side hands have room for before they close up
const OTHER_STEP = 0.2 // between the cards of the others' hands, of card height or width
const SHORT_BOARD = 420 // below this many pixels the hand opposite is slid part way off the top
const SHORT_SHOWS = 0.4 // leaving this much of it, of card height
const MAX_CARD_W = 150
const MIN_CARD_W = 26

/**
 * The player's hand along the bottom, the others' down each side and across the top, and the
 * stock and discards in the middle. The card size answers to the board alone; only the hands
 * close up as they grow, and the player's on a narrow board goes on to a second row.
 * @param {number} width
 * @param {number} height
 * @param {EightsState} state
 * @returns {Layout}
 */
export function eightsLayout(width, height, state) {
  const northShows = height < SHORT_BOARD ? SHORT_SHOWS : 1
  const tall = PAD + northShows + NAME_H + PAD + 1 + PAD + CALL_H + PAD + NAME_H + RAISE + 1 + PAD
  // Two side hands, with the stock and the discards between them.
  const byWidth = width / (2 + 2.3 + 0.8)

  /** @param {number} cardW how many cards fit in a row before they are too close to tell apart */
  const inRow = (cardW) => 1 + Math.floor((width - 2 * PAD * cardW * CARD_RATIO - cardW) / (cardW * HAND_STEP_MIN))
  let cardW = Math.min(byWidth, height / (CARD_RATIO * tall), MAX_CARD_W)
  const twoRows = inRow(cardW) < LONG_HAND
  // Room is kept for the second row from the start, so the cards need not shrink when it comes.
  if (twoRows) cardW = Math.min(cardW, height / (CARD_RATIO * (tall + ROW_RISE)))
  cardW = Math.max(MIN_CARD_W, cardW)

  const cardH = cardW * CARD_RATIO
  const pad = cardH * PAD
  const nameH = cardH * NAME_H
  const middle = width / 2

  /** @type {Record<string, { x: number, y: number }>} */
  const piles = {}

  // The player's hand, centred whatever its size, the first half behind if it needs two rows.
  const southY = height - pad - cardH
  const held = state.hands[0].length
  const behind = twoRows && held > inRow(cardW) ? Math.ceil(held / 2) : 0
  /** @param {number} count @param {number} most the step the cards take given room @param {number} room */
  const stepFor = (count, most, room) => (count > 1 ? Math.max(0, Math.min(most, (room - cardW) / (count - 1))) : 0)
  const handStep = stepFor(Math.max(behind, held - behind), cardW * HAND_STEP, width - 2 * pad)
  /** @param {number} place @param {number} count @param {number} y */
  const inHand = (place, count, y) => ({
    x: middle - (cardW + Math.max(0, count - 1) * handStep) / 2 + place * handStep,
    y,
  })
  HAND_IDS.forEach((id, index) => {
    // Places nobody is using wait under the last card.
    const place = Math.max(0, Math.min(index, held - 1))
    piles[id] =
      place < behind
        ? inHand(place, behind, southY - cardH * ROW_RISE)
        : inHand(place - behind, held - behind, southY)
  })
  const handTop = southY - (behind ? cardH * ROW_RISE : 0)
  const nameY = handTop - cardH * RAISE - nameH
  // Where everything above the player's hand stops, second row or not, so none of it moves when
  // the hand takes one.
  const above = southY - (twoRows ? cardH * ROW_RISE : 0) - cardH * RAISE - nameH

  // Across the table, between the two side hands.
  const northY = northShows === 1 ? pad : -cardH * (1 - northShows)
  const northBottom = northY + cardH
  const acrossStep = stepFor(state.hands[2].length, cardW * OTHER_STEP, width - 2 * (cardW + 2 * pad))
  piles.o2 = { x: middle - (cardW + Math.max(0, state.hands[2].length - 1) * acrossStep) / 2, y: northY }

  // Down the sides, each hand centred on the room there is. The names go under where a long hand
  // would end, and stay there however many cards are held.
  const sideTop = pad
  const sideRoom = above - pad - nameH - sideTop
  const sideMiddle = sideTop + sideRoom / 2
  const sideHeight = Math.min(sideRoom, cardH * (1 + (SIDE_ROOM - 1) * OTHER_STEP))
  const sideNameY = sideMiddle + sideHeight / 2
  /** @param {number} seat */
  const side = (seat) => {
    const count = state.hands[seat].length
    const step = count > 1 ? Math.max(0, Math.min(cardH * OTHER_STEP, (sideHeight - cardH) / (count - 1))) : 0
    return { y: sideMiddle - (cardH + Math.max(0, count - 1) * step) / 2, step }
  }
  const west = side(1)
  const east = side(3)
  piles.o1 = { x: pad, y: west.y }
  piles.o3 = { x: width - pad - cardW, y: east.y }

  // The stock and the discards, midway between the hand opposite and the player's.
  const top = northBottom + nameH
  const callH = cardH * CALL_H
  const centre = (top + above - cardH - pad - callH) / 2
  piles.stock = { x: middle - cardW * 1.1, y: centre }
  piles.waste = { x: middle + cardW * 0.1, y: centre }

  const nameW = cardW * 2
  /** @param {number} seat */
  const name = (seat) => (state.status === 'playing' ? `${PLAYERS[seat]}: ${state.hands[seat].length}` : PLAYERS[seat])
  /** @type {NonNullable<Layout['labels']>} */
  const labels = [
    { text: name(0), x: pad, y: nameY, width: nameW, height: nameH, align: 'left' },
    { text: name(1), x: pad, y: sideNameY, width: nameW, height: nameH, align: 'left' },
    { text: name(2), x: middle - nameW / 2, y: northBottom, width: nameW, height: nameH, align: 'center' },
    { text: name(3), x: width - pad - nameW, y: sideNameY, width: nameW, height: nameH, align: 'right' },
  ]
  const called = calledSuit(state)
  if (called) {
    const plaqueW = Math.max(96, cardW * 1.5)
    labels.push({
      text: `${SUIT_MARKS[called]} ${SUIT_NAMES[called]}`,
      x: middle - plaqueW / 2,
      y: centre + cardH + pad,
      width: plaqueW,
      height: Math.max(18, callH),
      align: 'center',
      plaque: called === 'H' || called === 'D' ? 'red' : 'black',
    })
  }

  return {
    cardW,
    cardH,
    gapX: handStep - cardW,
    fanUp: west.step,
    fanDown: west.step,
    columnFans: { o1: west.step, o3: east.step },
    wasteFan: acrossStep,
    piles,
    labels,
  }
}

// --- words -------------------------------------------------------------------------------

/** What the player is being asked for. @param {EightsState} state */
function prompt(state) {
  if (state.status !== 'playing' || state.phase === 'scored') return ''
  if (state.phase === 'choosing') return 'Choose a suit.'
  if (state.phase === 'over') {
    const out = state.hands.findIndex((hand) => hand.length === 0)
    return out === -1 ? 'Nobody can play. The hand is over.' : `${does(out, 'is', 'are')} out of cards.`
  }
  if (state.turn !== 0) return `${PLAYERS[state.turn]} to play.`

  const drawn = state.hands[0].find((card) => card.id === state.drawn[state.drawn.length - 1])
  const news = drawn ? `You drew the ${cardName(drawn)}. ` : ''
  if (pending(state) === 'pass') return `${news}You cannot play, so you pass.`
  if (drawRefusal(state) === null) return news ? `${news}Draw again.` : 'You have nothing to play. Click the stock to draw.'
  return news ? `${news}You can play now.` : `Your turn. Play ${wanted(state)}.`
}

/** @type {Variant} */
export const eights = {
  id: 'eights',
  name: 'Crazy Eights',
  title: 'Crazy Eights',
  blurb: 'Crazy Eights, against three computer players: match the last card, and be the first with none left.',
  help: eightsHelp,

  deal: (settings, gameNumber) => createEights({ gameNumber, timed: settings.timed }),
  dealSettings: ['timed'],
  rulesOf: (/** @type {EightsState} */ state) => ({ timed: state.timed }),
  serialize: serializeEights,
  deserialize: deserializeEights,

  allCards: (/** @type {EightsState} */ state) => [...state.hands.flat(), ...state.stock, ...state.waste],
  pileIds: ['stock', 'waste', ...OTHER_IDS, ...HAND_IDS],
  dropTargetIds: ['waste'],
  getPile,
  pileKind,
  pileLabel(pileId, /** @type {EightsState|undefined} */ state) {
    if (pileId === 'stock') return 'Stock'
    if (pileId === 'waste') {
      const called = state && calledSuit(state)
      return called ? `Discard pile, ${SUIT_NAMES[called]} called` : 'Discard pile'
    }
    if (pileId[0] === 'o') return `${PLAYERS[Number(pileId.slice(1))]}'s hand`
    return state?.drawn.includes(heldCard(state, pileId) ?? '') ? 'your hand, just drawn' : 'your hand'
  },

  canTake(/** @type {EightsState} */ state, fromId) {
    const id = heldCard(state, fromId)
    return id !== undefined && canPlay(state, id)
  },
  canMove(/** @type {EightsState} */ state, fromId, toId) {
    const id = heldCard(state, fromId)
    return toId === 'waste' && id !== undefined && canPlay(state, id)
  },
  move(/** @type {EightsState} */ state, fromId, toId) {
    const id = heldCard(state, fromId)
    return toId === 'waste' && id !== undefined && play(state, id)
  },
  moveRefusal(/** @type {EightsState} */ state, fromId) {
    const id = heldCard(state, fromId)
    return id ? refusal(state, id) : null
  },
  tapPlay(/** @type {EightsState} */ state, pileId) {
    const id = heldCard(state, pileId)
    return id !== undefined && play(state, id)
  },
  sendToFoundation: () => false,
  draw,
  drawRefusal,
  // Only ever seen empty until somebody next has to draw, which shuffles the discards.
  stockMarker: (/** @type {EightsState} */ state) =>
    state.stock.length === 0 && state.waste.length > 1 && state.status === 'playing' ? 'recyclable' : null,
  undo: () => false,
  isStuck: () => false,
  setElapsed,
  forceWin,

  turns: {
    wait(/** @type {EightsState} */ state, settings) {
      const next = pending(state)
      return next && SPEEDS[speedOf(settings.eightsSpeed)][next]
    },
    step(/** @type {EightsState} */ state) {
      const done = advance(state)
      if (!done) return null
      if (done.did === 'draw') return does(done.seat, 'draws', 'draw')
      if (done.did === 'pass') return does(done.seat, 'passes', 'pass')
      if (!done.card) return null
      const call = done.suit ? ` and calls ${SUIT_NAMES[done.suit]}` : ''
      return `${does(done.seat, 'plays', 'play')} the ${cardName(done.card)}${call}`
    },
    prompt,
    choice(/** @type {EightsState} */ state) {
      if (state.phase !== 'choosing' || state.status !== 'playing') return null
      return {
        title: 'Crazy Eights',
        message: 'Which suit do you call?',
        options: SUITS.map((suit) => {
          const count = state.hands[0].filter((card) => card.suit === suit && !isEight(card)).length
          return { value: suit, label: `${SUIT_MARKS[suit]} ${SUIT_NAMES[suit]}`, note: `you hold ${count}` }
        }),
        cancel: 'Take Back',
      }
    },
    choose(/** @type {EightsState} */ state, value) {
      if (value === null) takeBack(state)
      else callSuit(state, /** @type {Suit} */ (value))
    },
    sheetDue: (/** @type {EightsState} */ state) => state.phase === 'scored' && state.status === 'playing',
    closeSheet: nextRound,
    sheet(/** @type {EightsState} */ state) {
      const last = state.sheet[state.sheet.length - 1]
      const out = state.hands.findIndex((hand) => hand.length === 0)
      /** @type {string|null} */
      let note = null
      if (state.phase === 'scored' && last) {
        note = out === -1 ? 'Nobody could play.' : `${does(out, 'goes', 'go')} out and ${out === 0 ? 'score' : 'scores'} ${last[out]}.`
      }
      return { players: PLAYERS, rounds: state.sheet, totals: totals(state), note, highestLeads: true }
    },
  },

  computeLayout(width, height, /** @type {EightsState} */ state) {
    const layout = eightsLayout(width, height, state)
    if (state.status !== 'won') return layout
    // Won, the pack is put away into four suit piles across the top for the cascade.
    return withGatherPiles({ ...layout, labels: [] }, width)
  },
  navigation: { getPile, topRow: [], columns: [], columnOf: {}, grid: [['stock', 'waste'], HAND_IDS], start: HAND_IDS[0] },
  navigationFor(/** @type {EightsState} */ state) {
    const hand = HAND_IDS.slice(0, state.hands[0].length)
    const grid = [['stock', 'waste'], hand].filter((row) => row.length > 0)
    return { ...eights.navigation, grid, start: hand[0] ?? 'waste' }
  },
  cardOffsets(layout, pileId, pile, /** @type {EightsState} */ state) {
    if (state.status === 'won') return gatheredOffsets(layout, pileId, pile)
    if (pileId === 'o2') return pile.map((_, index) => ({ x: index * layout.wasteFan, y: 0 }))
    if (pileId[0] === 'o') return pile.map((_, index) => ({ x: 0, y: index * (layout.columnFans?.[pileId] ?? 0) }))
    if (pileId[0] === 't') {
      return pile.map((card) => ({ x: 0, y: state.drawn.includes(card.id) ? -layout.cardH * RAISE : 0 }))
    }
    return pile.map(() => ({ x: 0, y: 0 }))
  },
  stackOrder: (/** @type {EightsState} */ state) =>
    state.status === 'won' ? gatheredOrder(eights.allCards(state)) : null,
  // The suit piles sit in the middle of the board, so the cards go either way at even odds.
  cascadeRightChance: 0.5,
  cascadeCards: (/** @type {EightsState} */ state) => gatheredCascade(eights.allCards(state)),

  scoreText: (/** @type {EightsState} */ state) => `Score: ${state.score}`,
  winMessage: (/** @type {EightsState} */ state) => `You win with ${pointsWord(state.score)}! Deal again?`,
  lossMessage(/** @type {EightsState} */ state) {
    const scores = totals(state)
    return lossWords(scores, Math.max(...scores))
  },

  options: {
    build: (settings, common) => [speedFieldset(settings.eightsSpeed), fieldset('Options', common)],
    read: ({ radio }, settings) => ({ eightsSpeed: speedOf(radio('speed') ?? settings.eightsSpeed) }),
  },
}
