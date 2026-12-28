/**
 * FreeCell's Help. The table of how many cards can move is worked out by the engine, so the two
 * cannot disagree. See `book.js` for the link shorthand.
 */
import { CELLS, COLUMNS, maxRun } from '../engine/freecell.js'

/**
 * The longest run that can move with so much room.
 * @param {number} cells free cells open
 * @param {number} columns empty columns, not counting the one moved to
 */
function room(cells, columns) {
  /** @param {number} size @param {number} empty */
  const piles = (size, empty) => Array.from({ length: size }, (_, index) => (index < empty ? [] : [null]))
  return maxRun(/** @type {any} */ ({ cells: piles(CELLS, cells), tableau: piles(COLUMNS, columns) }))
}

const roomRows = Array.from({ length: CELLS + 1 }, (_, index) => {
  const cells = CELLS - index
  return `<tr><td>${cells}</td>${[0, 1, 2].map((columns) => `<td>${room(cells, columns)}</td>`).join('')}</tr>`
}).join('')

/** @type {import('./book.js').GameHelp} */
export const freecellHelp = {
  topics: [
    {
      id: 'overview',
      title: 'Overview',
      html: `
        <p>In FreeCell every card is face up from the start. There is no luck after the deal, only
          planning. You sort the cards into four [[?foundation|foundations]], one for each suit, from
          the Ace up to the King.</p>
        <p>The board has three parts:</p>
        <ul>
          <li>Four [[?free-cell|free cells]] at the top left, which start out empty.</li>
          <li>Four foundations at the top right.</li>
          <li>Eight [[?column|columns]] below, holding all 52 cards.</li>
        </ul>
        <p>Nearly every deal can be won. Game 11982 is a famous exception.</p>
        <p>See also: [[playing|How to Play]], [[rules|Rules]]</p>`,
    },
    {
      id: 'playing',
      title: 'How to Play',
      html: `
        <h3>To move a card</h3>
        <p>Drag it to a [[?free-cell|free cell]], a foundation or another column. In a column, it goes
          on a card one rank higher and the other colour, such as a red 6 on a black 7.</p>
        <h3>To move several cards</h3>
        <p>Drag the uppermost one of a [[?run|run]]. If there is not enough room to move that many, the
          status bar says how many you can. See [[runs|Moving Several Cards]].</p>
        <h3>To send a card away quickly</h3>
        <p>Double-click or right-click it. It goes to a foundation if it can, and otherwise to a free
          cell.</p>
        <h3>Cards that move by themselves</h3>
        <p>After your first move, cards you can no longer need go to the foundations on their own.
          Undoing your move brings them back too. You can turn this off in the
          [[options|options]].</p>
        <p>See also: [[moving|Moving Cards]], [[rules|Rules]]</p>`,
    },
    {
      id: 'rules',
      title: 'Rules',
      html: `
        <ul>
          <li>Columns build <b>down</b> in <b>alternating colours</b>.</li>
          <li>Each [[?free-cell|free cell]] holds one card.</li>
          <li>Any card can go in an empty column.</li>
          <li>Foundations build <b>up</b> in <b>one suit</b>, starting with the Ace.</li>
          <li>A card on a foundation stays there, unless you undo.</li>
          <li>A run can move as one if there is [[runs|enough room]].</li>
        </ul>
        <p>You win when all 52 cards are on the foundations. There is no score. The status bar counts
          the cards still to go.</p>`,
    },
    {
      id: 'runs',
      title: 'Moving Several Cards',
      html: `
        <p>Strictly, FreeCell moves one card at a time. Moving a [[?run|run]] is a shortcut for passing
          its cards through the free cells and empty columns. The more of those are open, the longer the
          run can be.</p>
        <table>
          <tr><th scope="col">Free cells open</th><th scope="col">No empty column</th>
            <th scope="col">One</th><th scope="col">Two</th></tr>
          ${roomRows}
        </table>
        <p>If you are moving the run <b>to</b> an empty column, do not count that column.</p>`,
    },
    {
      id: 'options',
      title: 'Options',
      html: `
        <p>Choose <b>Options</b> from the Game menu.</p>
        <dl>
          <dt>Send spare cards home</dt>
          <dd>Moves a card to its foundation once nothing left in play could need to go on it. You can
            change this in the middle of a game.</dd>
        </dl>
        <p>For the timer, the status bar and outline dragging, see
          [[appearance|Changing How It Looks]].</p>`,
    },
    {
      id: 'strategy',
      title: 'Strategy and Hints',
      html: `
        <ul>
          <li>Look the board over before you move anything. Find the Aces and twos, and see what is on
            top of them.</li>
          <li>Keep the free cells as empty as you can. Once they are full you can only move one card at a
            time.</li>
          <li>An empty column is worth more than a free cell, as it doubles the run you can move.</li>
          <li>Before you put a card in a free cell, know how you will get it out again.</li>
          <li>Try to empty a short column, or one without low cards, early on.</li>
          <li>To try the same deal again, choose <b>Select Game</b> from the Game menu. It already has the
            number filled in.</li>
        </ul>`,
    },
  ],
  terms: {
    column: 'One of the eight piles on the main part of the board, where cards are built down in alternating colours.',
    'free-cell': 'One of the four spaces at the top left. Each can hold any one card until you need it.',
    run: 'Neighbouring cards in a column that go down in order and alternate in colour.',
  },
}
