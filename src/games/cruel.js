/**
 * Cruel, presented to the app as a {@link Variant}. The rules are in `src/engine/cruel.js`.
 */
import {
  FOUNDATION_IDS,
  STACKS,
  TABLEAU_IDS,
  canMove,
  canTake,
  createCruel,
  forceWin,
  getPile,
  isStuck,
  move,
  moveRefusal,
  pileKind,
  redeal,
  redealRefusal,
  sendHome,
  setElapsed,
  undo,
} from '../engine/cruel.js'
import { deserializeCruel, serializeCruel } from '../engine/cruel-serialize.js'
import { CARD_RATIO } from '../ui/layout.js'
import { fieldset } from '../ui/dialogs.js'
import { cruelHelp } from '../help/cruel.js'

/** @typedef {import('./variant.js').Variant} Variant */
/** @typedef {import('../engine/cruel.js').CruelState} CruelState */
/** @typedef {import('../ui/layout.js').Layout} Layout */

const COLUMNS = STACKS / 2
const ROWS = 3

/** All as fractions of the card width or height, as in `layout.js`. */
const GAP_X = 0.12 // between stacks, of card width, at their tightest
const GAP_X_MAX = 0.42 // and at Windows' own spacing, the furthest they spread
const MARGIN_X = 0.12 // at each side of the board, of card width
const PAD_Y = 0.1 // above and below, of card height
const GAP_Y = 0.12 // between rows, of card height, at their tightest
const GAP_Y_MAX = 0.46 // and at Windows' own spacing
const BUTTON_H = 0.5 // the Deal button, of card height
const MAX_CARD_W = 170
const MIN_CARD_W = 26

/** The column each pile in the top row sits over, as in Windows. */
const TOP_ROW = Object.fromEntries([...FOUNDATION_IDS, 'stock'].map((id, index) => [id, index + 1]))

/**
 * The Windows Entertainment Pack's board: the foundations across the top with the Deal button to
 * their right, and two rows of six stacks underneath. Only the top card of a stack shows.
 * @param {number} width
 * @param {number} height
 * @returns {Layout}
 */
export function cruelLayout(width, height) {
  const byWidth = width / (COLUMNS + (COLUMNS - 1) * GAP_X + 2 * MARGIN_X)
  const byHeight = height / (CARD_RATIO * (ROWS + (ROWS - 1) * GAP_Y + 2 * PAD_Y))

  const cardW = Math.max(MIN_CARD_W, Math.min(byWidth, byHeight, MAX_CARD_W))
  const cardH = cardW * CARD_RATIO
  const gapX = Math.min(cardW * GAP_X_MAX, Math.max(cardW * GAP_X, (width - COLUMNS * cardW) / (COLUMNS + 1)))
  const gapY = Math.min(
    cardH * GAP_Y_MAX,
    Math.max(cardH * GAP_Y, (height - cardH * (ROWS + 2 * PAD_Y)) / (ROWS - 1)),
  )
  const left = (width - COLUMNS * cardW - (COLUMNS - 1) * gapX) / 2
  const top = cardH * PAD_Y

  /** @param {number} column @param {number} row */
  const at = (column, row) => ({ x: left + column * (cardW + gapX), y: top + row * (cardH + gapY) })

  /** @type {Record<string, { x: number, y: number }>} */
  const piles = {}
  for (const [id, column] of Object.entries(TOP_ROW)) piles[id] = at(column, 0)
  TABLEAU_IDS.forEach((id, index) => {
    piles[id] = at(index % COLUMNS, 1 + Math.floor(index / COLUMNS))
  })

  // The button is shorter than a card, and centred on the foundations beside it.
  const stockSize = { width: cardW, height: cardH * BUTTON_H }
  piles.stock.y += (cardH - stockSize.height) / 2

  return { cardW, cardH, gapX, fanUp: 0, fanDown: 0, wasteFan: 0, piles, stockSize }
}

/** @param {string} pileId */
function pileLabel(pileId) {
  if (pileId === 'stock') return 'Deal button'
  return `${pileKind(pileId) === 'foundation' ? 'Foundation' : 'Stack'} ${Number(pileId.slice(1)) + 1}`
}

/** @type {Variant} */
export const cruel = {
  id: 'cruel',
  name: 'Cruel',
  title: 'Cruel',
  blurb: 'Cruel solitaire: twelve stacks to clear, dealt again whenever you run out of moves.',
  help: cruelHelp,

  deal: (settings, gameNumber) => createCruel({ gameNumber, timed: settings.timed }),
  dealSettings: ['timed'],
  rulesOf: (/** @type {CruelState} */ state) => ({ timed: state.timed }),
  serialize: serializeCruel,
  deserialize: deserializeCruel,

  allCards: (/** @type {CruelState} */ state) => [...state.foundations, ...state.tableau].flat(),
  pileIds: ['stock', ...FOUNDATION_IDS, ...TABLEAU_IDS],
  dropTargetIds: [...FOUNDATION_IDS, ...TABLEAU_IDS],
  getPile,
  pileKind,
  pileLabel,

  canTake,
  canMove,
  move,
  moveRefusal,
  draw: redeal,
  drawRefusal: redealRefusal,
  stockButton: () => ({ label: 'Deal' }),
  stockMarker: () => null,
  sendToFoundation: sendHome,
  undo,
  isStuck,
  setElapsed,
  forceWin,

  computeLayout: cruelLayout,
  navigation: {
    getPile,
    topRow: [],
    columns: [],
    columnOf: {},
    grid: [[...FOUNDATION_IDS, 'stock'], TABLEAU_IDS.slice(0, COLUMNS), TABLEAU_IDS.slice(COLUMNS)],
    across: { ...TOP_ROW, ...Object.fromEntries(TABLEAU_IDS.map((id, index) => [id, index % COLUMNS])) },
    start: TABLEAU_IDS[0],
  },
  cardOffsets: (_layout, _pileId, pile) => pile.map(() => ({ x: 0, y: 0 })),

  // The foundations sit mid-board, so the cards go either way at even odds.
  cascadeRightChance: 0.5,
  cascadeCards(/** @type {CruelState} */ state) {
    const cards = []
    // Kings first, then queens -- one from each foundation in turn.
    for (let depth = 12; depth >= 0; depth--) {
      for (const pile of state.foundations) {
        if (pile[depth]) cards.push(pile[depth])
      }
    }
    return cards
  },

  scoreText: (/** @type {CruelState} */ state) => `Score: ${state.score}`,
  winMessage: () => 'You win! Deal again?',
  // The cards left when a game ends, won or not, so the statistics keep the fewest.
  bestScore: (/** @type {CruelState} */ state) => state.score,
  lowScoreWins: true,

  options: {
    build: (_settings, common) => [fieldset('Options', common)],
    read: () => ({}),
  },
}
