/**
 * FreeCell, presented to the app as a {@link Variant}. The rules are in `src/engine/freecell.js`.
 */
import {
  CELL_IDS,
  COLUMNS,
  FOUNDATION_IDS,
  TABLEAU_IDS,
  autoPlayStep,
  canAutoPlay,
  canMove,
  canTake,
  cardsLeft,
  createFreeCell,
  forceWin,
  getPile,
  isStuck,
  move,
  moveRefusal,
  pileKind,
  sendAway,
  setElapsed,
  undo,
} from '../engine/freecell.js'
import { deserializeFreeCell, serializeFreeCell } from '../engine/freecell-serialize.js'
import { cardOffsets, columnProfile, computeLayout } from '../ui/layout.js'
import { field, fieldset } from '../ui/dialogs.js'
import { freecellHelp } from '../help/freecell.js'

/** @typedef {import('./variant.js').Variant} Variant */
/** @typedef {import('../engine/freecell.js').FreeCellState} FreeCellState */

/** Free cells over the left-hand columns, foundations over the right. */
const COLUMN_OF = Object.fromEntries([...CELL_IDS, ...FOUNDATION_IDS].map((id, index) => [id, index]))

/** @type {import('../ui/layout.js').LayoutSpec} */
const LAYOUT = {
  columns: COLUMNS,
  tableauIds: TABLEAU_IDS,
  topRow: COLUMN_OF,
  // FreeCell is played by reading the covered cards, so each has to show its suit as well as its
  // rank, which takes more of a fan than other games need. Room for that in the longest column
  // there can be -- nineteen cards -- would cost a fifth of the card size on a wide board, so
  // it is kept for twelve; a longer column, mostly one ordered run by then, tightens its own.
  reserveSteps: 11,
  fanMin: 0.2,
}

/** Between neighbouring cells, and neighbouring foundations, in card widths. */
const CELL_GAP = 0.04

/** @param {string} pileId */
function pileLabel(pileId) {
  const number = Number(pileId.slice(1)) + 1
  return `${{ c: 'Free cell', f: 'Foundation', t: 'Column' }[pileId[0]]} ${number}`
}

/** @type {Variant} */
export const freecell = {
  id: 'freecell',
  name: 'FreeCell',
  title: 'FreeCell',
  blurb: 'FreeCell solitaire: every card in sight, and four cells to juggle them through.',
  help: freecellHelp,

  deal: (settings, gameNumber) => createFreeCell({ gameNumber, timed: settings.timed }),
  dealSettings: ['timed'],
  rulesOf: (/** @type {FreeCellState} */ state) => ({ timed: state.timed }),
  serialize: serializeFreeCell,
  deserialize: deserializeFreeCell,

  allCards: (/** @type {FreeCellState} */ state) => [...state.cells, ...state.foundations, ...state.tableau].flat(),
  pileIds: [...CELL_IDS, ...FOUNDATION_IDS, ...TABLEAU_IDS],
  dropTargetIds: [...CELL_IDS, ...FOUNDATION_IDS, ...TABLEAU_IDS],
  getPile,
  pileKind,
  pileLabel,

  canTake,
  canMove,
  move,
  moveRefusal,
  // Every card is dealt at the start: there is no stock.
  draw: () => false,
  stockMarker: () => null,
  sendToFoundation: sendAway,
  undo,
  isStuck,
  setElapsed,
  forceWin,
  canAutoFinish: canAutoPlay,
  autoFinishStep: autoPlayStep,
  autoFinishSetting: 'freecellAutoPlay',
  autoFinishMessage: 'Sending cards home',

  computeLayout(width, height, /** @type {FreeCellState} */ state) {
    const layout = computeLayout(width, height, columnProfile(state), LAYOUT)
    // As in Windows, the cells huddle in the left-hand corner and the foundations in the right,
    // which opens a gap between them to tell the two apart.
    const step = layout.cardW * (1 + CELL_GAP)
    const left = layout.piles.t0.x
    const right = layout.piles[TABLEAU_IDS[COLUMNS - 1]].x
    const top = layout.piles.c0.y
    CELL_IDS.forEach((id, index) => {
      layout.piles[id] = { x: left + index * step, y: top }
    })
    FOUNDATION_IDS.forEach((id, index) => {
      layout.piles[id] = { x: right - (FOUNDATION_IDS.length - 1 - index) * step, y: top }
    })
    return layout
  },
  navigation: {
    getPile,
    topRow: [...CELL_IDS, ...FOUNDATION_IDS],
    columns: TABLEAU_IDS,
    columnOf: COLUMN_OF,
  },
  cardOffsets: (layout, pileId, pile) => cardOffsets(layout, pileId, pile, 1),

  cascadeCards(/** @type {FreeCellState} */ state) {
    const cards = []
    // Kings first, then queens -- one from each foundation in turn.
    for (let depth = 12; depth >= 0; depth--) {
      for (const pile of state.foundations) {
        if (pile[depth]) cards.push(pile[depth])
      }
    }
    return cards
  },

  // FreeCell was never scored; Windows counted down the cards left to send home instead.
  scoreText: (/** @type {FreeCellState} */ state) => `Cards left: ${cardsLeft(state)}`,
  winMessage: () => 'You win! Deal again?',

  options: {
    build: (settings, common) => [
      fieldset('Options', [
        ...common,
        field('checkbox', 'freecellAutoPlay', 'Send spare cards home', settings.freecellAutoPlay),
      ]),
    ],
    read: ({ checkbox }) => ({ freecellAutoPlay: checkbox('freecellAutoPlay') }),
  },
}
