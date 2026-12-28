/**
 * Klondike's Help. The points are read from the scoring rules, so the two cannot disagree. See
 * `book.js` for the link shorthand.
 */
import {
  FREE_PASSES,
  RECYCLE_PENALTY,
  TIME_PENALTY,
  TIME_PENALTY_INTERVAL,
  VEGAS_PER_CARD,
  VEGAS_STAKE,
  allowedPasses,
  flipScore,
  moveScore,
} from '../engine/scoring.js'
import { signed } from './format.js'

/** @type {import('./book.js').GameHelp} */
export const klondikeHelp = {
  topics: [
    {
      id: 'overview',
      title: 'Overview',
      html: `
        <p>Klondike is the game most people mean by "solitaire". You sort a shuffled deck into four
          [[?foundation|foundations]], one for each suit, from the Ace up to the King.</p>
        <p>The board has three parts:</p>
        <ul>
          <li>The [[?stock|stock]] and the [[?waste|waste]], at the top left.</li>
          <li>Four foundations, at the top right, which start out empty.</li>
          <li>Seven [[?column|columns]] below them, holding from one card to seven. Only the last
            card of each starts face up.</li>
        </ul>
        <p>Not every deal can be won, even with perfect play.</p>
        <p>See also: [[playing|How to Play]], [[rules|Rules]]</p>`,
    },
    {
      id: 'playing',
      title: 'How to Play',
      html: `
        <h3>To turn up cards</h3>
        <p>Click the [[?stock|stock]]. One card or three go to the [[?waste|waste]], depending on
          your [[options|options]]. Only the top one can be played.</p>
        <h3>To go through the stock again</h3>
        <p>When the stock is empty, click the space it leaves to turn the waste back over. A crossed
          circle there means you have no passes left.</p>
        <h3>To build the columns</h3>
        <p>Drag a card onto one that is a rank higher and the other colour, such as a red 6 onto a
          black 7. A face-down card turns up by itself once it is uncovered.</p>
        <h3>To send a card to a foundation</h3>
        <p>Double-click or right-click it, or drag it there.</p>
        <h3>To finish</h3>
        <p>Once no card in the columns is face down, the rest are played for you. You can turn this
          off in the [[options|options]].</p>
        <p>See also: [[moving|Moving Cards]], [[rules|Rules]]</p>`,
    },
    {
      id: 'rules',
      title: 'Rules',
      html: `
        <ul>
          <li>Columns build <b>down</b> in <b>alternating colours</b>.</li>
          <li>A [[?run|run]] of face-up cards can move as one, starting from any card in it.</li>
          <li>Only a King, or a run that starts with one, can go in an empty column.</li>
          <li>Foundations build <b>up</b> in <b>one suit</b>, starting with the Ace.</li>
          <li>The top card of a foundation can come back to a column, though it may cost you
            points.</li>
          <li>You can go through the stock as often as you like, except in Vegas scoring. Extra passes
            cost points in Standard. See [[scoring|Scoring]].</li>
        </ul>
        <p>You win when all 52 cards are on the foundations.</p>`,
    },
    {
      id: 'scoring',
      title: 'Scoring',
      html: `
        <p>Choose Standard, Vegas or no scoring in the [[options|options]]. Undoing a move takes back
          its points as well.</p>
        <h3>Standard</h3>
        <table>
          <tr><th scope="col">Points</th><th scope="col">For</th></tr>
          <tr><td>${signed(moveScore('standard', 'waste', 'foundation'))}</td>
            <td>Each card moved to a foundation</td></tr>
          <tr><td>${signed(moveScore('standard', 'waste', 'tableau'))}</td>
            <td>Each card moved from the waste to a column</td></tr>
          <tr><td>${signed(flipScore('standard'))}</td>
            <td>Each face-down card turned up in a column</td></tr>
          <tr><td>${signed(moveScore('standard', 'foundation', 'tableau'))}</td>
            <td>Each card moved from a foundation back to a column</td></tr>
          <tr><td>${signed(RECYCLE_PENALTY[1])}</td>
            <td>Drawing one: each pass through the stock after the first</td></tr>
          <tr><td>${signed(RECYCLE_PENALTY[3])}</td>
            <td>Drawing three: each pass after the first ${FREE_PASSES[3]}</td></tr>
          <tr><td>${signed(TIME_PENALTY)}</td>
            <td>Every ${TIME_PENALTY_INTERVAL} seconds of a timed game</td></tr>
        </table>
        <p>The score never drops below zero. Winning a timed game in more than 30 seconds earns a
          bonus, and the faster you win the bigger it is.</p>
        <h3>Vegas</h3>
        <p>You pay $${-VEGAS_STAKE} for the deck and earn $${VEGAS_PER_CARD} for each card you move to
          a foundation. Taking one back off costs you that $${VEGAS_PER_CARD}. Time does not count.</p>
        <p>You get ${allowedPasses('vegas', 1) === 1 ? 'one pass' : `${allowedPasses('vegas', 1)} passes`}
          through the stock when drawing one, or ${allowedPasses('vegas', 3)} when drawing three.</p>
        <p>With <b>Keep score</b> on, your balance carries over from game to game. Resetting your
          [[statistics|statistics]] sets it back to zero.</p>`,
    },
    {
      id: 'options',
      title: 'Options',
      html: `
        <p>Choose <b>Options</b> from the Game menu. Changing the draw, the scoring or the timer
          deals a new game, and a game in progress then counts as a loss.</p>
        <dl>
          <dt>Draw one, Draw three</dt>
          <dd>How many cards each click on the stock turns up. Drawing three is harder.</dd>
          <dt>Scoring</dt>
          <dd>Standard, Vegas or None. See [[scoring|Scoring]].</dd>
          <dt>Auto-finish</dt>
          <dd>Plays the last cards for you once none in the columns are face down.</dd>
          <dt>Keep score (Vegas)</dt>
          <dd>Carries your Vegas balance from one game to the next.</dd>
        </dl>
        <p>For the timer, the status bar and outline dragging, see
          [[appearance|Changing How It Looks]].</p>`,
    },
    {
      id: 'strategy',
      title: 'Strategy and Hints',
      html: `
        <ul>
          <li>Turn a card from the stock before anything else. It costs nothing, and gives you more
            to choose from.</li>
          <li>Given a choice, make the move that turns up a face-down card, and favour the column
            with the most of them.</li>
          <li>Don't empty a column until you have a King to put there.</li>
          <li>Aces and twos can go straight to the foundations. Think before sending higher cards,
            as you may want them in the columns to hold others.</li>
          <li>When drawing three, playing one card from the waste changes which cards come up on the
            next pass. Sometimes it pays to leave a card alone.</li>
          <li>Stuck? Undo a few moves and try another way.</li>
        </ul>`,
    },
  ],
  terms: {
    column: 'One of the seven piles on the main part of the board, where cards are built down in alternating colours.',
  },
}
