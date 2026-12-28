/**
 * Golf's Help. See `book.js` for the link shorthand.
 */

/** @type {import('./book.js').GameHelp} */
export const golfHelp = {
  topics: [
    {
      id: 'overview',
      title: 'Overview',
      html: `
        <p>In Golf you clear seven [[?column|columns]] of cards onto a single pile. As in the sport, the
          lowest score is the best.</p>
        <p>The board has three parts:</p>
        <ul>
          <li>Seven columns of five cards across the top, all face up.</li>
          <li>The [[?stock|stock]] at the bottom left, with the number of cards left in it shown
            underneath.</li>
          <li>The [[?waste|waste]] beside it, which starts with one card.</li>
        </ul>
        <p>See also: [[playing|How to Play]], [[rules|Rules]]</p>`,
    },
    {
      id: 'playing',
      title: 'How to Play',
      html: `
        <h3>To play a card</h3>
        <p>Click the last card of a column. It goes to the [[?waste|waste]] if it is one rank above or
          below the top card there. You can also drag it.</p>
        <h3>When nothing can be played</h3>
        <p>Click the [[?stock|stock]] to put a new card on the waste.</p>
        <h3>When the stock is empty</h3>
        <p>If your [[options|options]] allow another pass, click the space it leaves to turn the waste
          back over. The top card of the waste stays where it is. A crossed circle there means you have
          no passes left.</p>
        <p>See also: [[rules|Rules]], [[scoring|Scoring]]</p>`,
    },
    {
      id: 'rules',
      title: 'Rules',
      html: `
        <ul>
          <li>Play a card that is <b>one rank higher or lower</b> than the top of the waste. On a 7 you
            can play a 6 or an 8.</li>
          <li>Suits do not matter.</li>
          <li>Only the last card of a column can be played.</li>
          <li>Only a 2 can go on an Ace, and nothing at all on a King. The [[options|options]] can change
            this.</li>
          <li>Nothing can be put on a column, even an empty one.</li>
          <li>You go through the stock once, unless you choose otherwise in the options.</li>
        </ul>
        <p>You win when every column is empty.</p>`,
    },
    {
      id: 'scoring',
      title: 'Scoring',
      html: `
        <p>Your score is the number of cards left in the columns. It starts at 35 and comes down as you
          play.</p>
        <p>If you clear every column, each card still in the stock takes off one more, so a very good
          game ends below zero.</p>
        <p>Your [[statistics|statistics]] keep your lowest score as the best.</p>`,
    },
    {
      id: 'options',
      title: 'Options',
      html: `
        <p>Choose <b>Options</b> from the Game menu. Changing any of these, or the timer, deals a new
          game, and a game in progress then counts as a loss.</p>
        <dl>
          <dt>Passes through the deck</dt>
          <dd>How many times you can go through the stock: once, three times or without limit.</dd>
          <dt>Wrap King and Ace</dt>
          <dd>Lets a King go on an Ace. An Ace can go on a King too, if you turn off the option below. This
            makes the game easier.</dd>
          <dt>Nothing plays on a King</dt>
          <dd>Once a King is on the waste, only a card from the stock can cover it. Turn this off to let a
            Queen go on a King, which makes the game easier.</dd>
        </dl>
        <p>For the timer, the status bar and outline dragging, see
          [[appearance|Changing How It Looks]].</p>`,
    },
    {
      id: 'strategy',
      title: 'Strategy and Hints',
      html: `
        <ul>
          <li>Every card is in sight, so work out a whole sequence before you play the first card of
            it.</li>
          <li>A sequence can turn round. Going 7, 8, 7, 6 clears more than going straight to the 6.</li>
          <li>A King ends a sequence, so play one last. It needs a Queen to go on, so try to keep a Queen for
            each King.</li>
          <li>In the same way, an Ace needs a 2 to go on, and only another 2 can follow it.</li>
          <li>Keep the columns even. An empty column gives you one card fewer to choose from.</li>
          <li>Save the stock for when you are really stuck, as cards left in it improve a winning
            score.</li>
        </ul>`,
    },
  ],
  terms: {
    column: 'One of the seven piles across the board. Cards only ever leave them.',
    stock: 'The face-down cards left over from the deal, turned up one at a time.',
  },
}
