/**
 * Spider's Help. The points are read from the engine, so the two cannot disagree. See `book.js`
 * for the link shorthand.
 */
import { MOVE_SCORE, STARTING_SCORE, SUIT_SCORE } from '../engine/spider.js'
import { signed } from './format.js'

/** @type {import('./book.js').GameHelp} */
export const spiderHelp = {
  topics: [
    {
      id: 'overview',
      title: 'Overview',
      html: `
        <p>Spider is played with two packs, 104 cards in all. You put together eight complete suits,
          each from the King down to the Ace. Each one leaves the board as you finish it.</p>
        <p>The board has three parts:</p>
        <ul>
          <li>Ten [[?column|columns]] across the top. The first four start with six cards and the
            rest with five. Only the last card of each is face up.</li>
          <li>The [[?stock|stock]] at the bottom right, in five stacks. Each stack is one deal.</li>
          <li>Your finished suits, at the bottom left.</li>
        </ul>
        <p>You choose how hard it is by playing with one suit, two or four. See
          [[options|Options]].</p>
        <p>See also: [[playing|How to Play]], [[rules|Rules]]</p>`,
    },
    {
      id: 'playing',
      title: 'How to Play',
      html: `
        <h3>To move a card</h3>
        <p>Drag it onto a card one rank higher, such as a 6 onto a 7. The suits do not have to
          match. A face-down card turns up by itself once it is uncovered.</p>
        <h3>To move several cards</h3>
        <p>Drag the uppermost one. They must be a [[?run|run]] of one suit.</p>
        <h3>To deal more cards</h3>
        <p>Click the [[?stock|stock]]. One card goes face up on every column. No column may be empty
          when you do this.</p>
        <h3>To finish a suit</h3>
        <p>Build it from King to Ace in one column. It is put away for you.</p>
        <p>See also: [[moving|Moving Cards]], [[rules|Rules]]</p>`,
    },
    {
      id: 'rules',
      title: 'Rules',
      html: `
        <ul>
          <li>Columns build <b>down</b>, in <b>any suit</b>.</li>
          <li>Only a [[?run|run]] of <b>one suit</b> can move as a group.</li>
          <li>Any card or run can go in an empty column.</li>
          <li>The stock deals five times, and only while every column has a card.</li>
          <li>A finished suit cannot be brought back, except by undoing.</li>
        </ul>
        <p>You win when all eight suits are finished.</p>`,
    },
    {
      id: 'scoring',
      title: 'Scoring',
      html: `
        <p>You start with ${STARTING_SCORE} points. The box at the bottom of the board shows your
          score and how many moves you have made.</p>
        <table>
          <tr><th scope="col">Points</th><th scope="col">For</th></tr>
          <tr><td>${signed(SUIT_SCORE)}</td><td>Each suit finished</td></tr>
          <tr><td>${signed(MOVE_SCORE)}</td><td>Each move, and each deal from the stock</td></tr>
        </table>
        <p>Moving a run counts as one move, however long it is. Undoing a move takes back its points
          as well. The score never drops below zero.</p>`,
    },
    {
      id: 'options',
      title: 'Options',
      html: `
        <p>Choose <b>Options</b> from the Game menu. Changing the difficulty or the timer deals a new
          game, and a game in progress then counts as a loss.</p>
        <dl>
          <dt>One suit (easy)</dt>
          <dd>Every card is a spade, so any run you build can move.</dd>
          <dt>Two suits (medium)</dt>
          <dd>Spades and hearts.</dd>
          <dt>Four suits (hard)</dt>
          <dd>Two ordinary packs.</dd>
        </dl>
        <p>For the timer, the status bar and outline dragging, see
          [[appearance|Changing How It Looks]].</p>`,
    },
    {
      id: 'strategy',
      title: 'Strategy and Hints',
      html: `
        <ul>
          <li>Build in suit whenever you can. A run of mixed suits is stuck where it is until you
            take it apart.</li>
          <li>Among moves that mix suits, start with the higher cards. They leave more room to build
            below them.</li>
          <li>Work to turn up face-down cards, and to empty a column.</li>
          <li>An empty column is worth a lot. Use it to sort mixed runs into suits.</li>
          <li>Make every useful move before you deal, as the new cards cover everything. You will
            need to fill any empty columns first.</li>
          <li>New to Spider? Start with one suit.</li>
        </ul>`,
    },
  ],
  terms: {
    column: 'One of the ten piles across the board, where cards are built down.',
    run: 'Neighbouring cards in a column that are in order and all of one suit, and so can be moved together.',
    stock: 'The face-down cards left over from the deal. Each click deals one onto every column.',
  },
}
