/**
 * Pyramid's Help. The points are read from the engine, so the two cannot disagree. See `book.js`
 * for the link shorthand.
 */
import { DRAW_SCORE, MATCH_SCORE, RECYCLE_SCORE } from '../engine/pyramid.js'
import { signed } from './format.js'

/** @type {import('./book.js').GameHelp} */
export const pyramidHelp = {
  topics: [
    {
      id: 'overview',
      title: 'Overview',
      html: `
        <p>In Pyramid you clear away 28 cards by matching pairs that add up to 13.</p>
        <p>The board has three parts:</p>
        <ul>
          <li>The pyramid, seven rows of face-up cards. Each card is overlapped by two in the row
            below, except in the bottom row.</li>
          <li>The [[?stock|stock]] and the [[?waste|waste]], at the top left.</li>
          <li>The discard pile at the top right, where matched cards go.</li>
        </ul>
        <p>See also: [[playing|How to Play]], [[rules|Rules]]</p>`,
    },
    {
      id: 'playing',
      title: 'How to Play',
      html: `
        <h3>To match two cards</h3>
        <p>Click one [[?free|free]] card and then the other, or drag one onto the other.</p>
        <h3>To remove a King</h3>
        <p>Click it. A King is worth 13 by itself.</p>
        <h3>To turn up cards</h3>
        <p>Click the [[?stock|stock]]. One card or three go to the [[?waste|waste]], depending on your
          [[options|options]].</p>
        <h3>To go through the stock again</h3>
        <p>When the stock is empty, click the space it leaves to turn the waste back over. A crossed
          circle there means you have no passes left.</p>
        <p>See also: [[moving|Moving Cards]], [[rules|Rules]]</p>`,
    },
    {
      id: 'rules',
      title: 'Rules',
      html: `
        <p>Number cards count as their number, and the Ace as 1. These are the pairs:</p>
        <table>
          <tr><th scope="col">Card</th><th scope="col">Goes with</th></tr>
          <tr><td>King</td><td>Nothing: remove it alone</td></tr>
          <tr><td>Queen</td><td>Ace</td></tr>
          <tr><td>Jack</td><td>2</td></tr>
          <tr><td>10</td><td>3</td></tr>
          <tr><td>9</td><td>4</td></tr>
          <tr><td>8</td><td>5</td></tr>
          <tr><td>7</td><td>6</td></tr>
        </table>
        <ul>
          <li>Suits do not matter.</li>
          <li>Both cards must be [[?free|free]]. The top card of the waste always is.</li>
          <li>A card can also be matched with the one it covers, if nothing else covers that
            one.</li>
        </ul>
        <p>You win when the pyramid is gone. The stock and waste need not be empty.</p>`,
    },
    {
      id: 'scoring',
      title: 'Scoring',
      html: `
        <table>
          <tr><th scope="col">Points</th><th scope="col">For</th></tr>
          <tr><td>${signed(MATCH_SCORE)}</td><td>Each pair, or King, removed</td></tr>
          <tr><td>${signed(DRAW_SCORE)}</td><td>Each card turned up from the stock</td></tr>
          <tr><td>${signed(RECYCLE_SCORE)}</td><td>Each time the waste is turned back over</td></tr>
        </table>
        <p>When drawing three, each click on the stock costs a point for every card it turns. The
          score can drop below zero. Undoing a move takes back its points as well.</p>`,
    },
    {
      id: 'options',
      title: 'Options',
      html: `
        <p>Choose <b>Options</b> from the Game menu. Changing the draw, the passes or the timer deals a
          new game, and a game in progress then counts as a loss.</p>
        <dl>
          <dt>Draw one, Draw three</dt>
          <dd>How many cards each click on the stock turns up. Only the top one can be played.</dd>
          <dt>Passes through the deck</dt>
          <dd>How many times you can go through the stock: once, three times or without limit.</dd>
        </dl>
        <p>For the timer, the status bar and outline dragging, see
          [[appearance|Changing How It Looks]].</p>`,
    },
    {
      id: 'strategy',
      title: 'Strategy and Hints',
      html: `
        <ul>
          <li>Remove Kings in the pyramid as soon as they are free. They can only be in the way.</li>
          <li>If a card has more than one match, choose the one that frees the most cards.</li>
          <li>Matching two cards in the pyramid clears twice as much as using one from the waste, and
            costs nothing to turn up.</li>
          <li>Look for cards that sit on top of their own matches. A 9 covering two 4s has only two
            4s left to go with, so plan for it early.</li>
          <li>When drawing three, taking a card from the waste changes which cards come up on the next
            pass.</li>
        </ul>`,
    },
  ],
  terms: {
    free: 'With no other card on top of it. A card in the pyramid is free once both cards overlapping it are gone.',
  },
}
