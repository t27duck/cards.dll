/**
 * TriPeaks' Help. The points are read from the engine, so the two cannot disagree. See `book.js`
 * for the link shorthand.
 */
import { DRAW_SCORE, LAST_PEAK_BONUS, LEFT_OVER_SCORE, PEAK_BONUS } from '../engine/tripeaks.js'
import { signed } from './format.js'

/** @type {import('./book.js').GameHelp} */
export const tripeaksHelp = {
  topics: [
    {
      id: 'overview',
      title: 'Overview',
      html: `
        <p>In TriPeaks you clear three overlapping peaks of cards by playing them one after another
          onto a single pile. Long [[?streak|streaks]] score best.</p>
        <p>The board has three parts:</p>
        <ul>
          <li>The three peaks, 28 cards in four rows. Only the bottom row starts face up.</li>
          <li>The [[?stock|stock]], below the peaks. The number of cards left in it is shown beside
            it.</li>
          <li>The [[?waste|waste]], to the right of the stock, which starts with one card.</li>
        </ul>
        <p>See also: [[playing|How to Play]], [[rules|Rules]]</p>`,
    },
    {
      id: 'playing',
      title: 'How to Play',
      html: `
        <h3>To play a card</h3>
        <p>Click it. It goes to the [[?waste|waste]] if it is one rank above or below the top card
          there. You can also drag it.</p>
        <h3>To turn up cards in the peaks</h3>
        <p>A face-down card turns up by itself once both cards overlapping it are gone.</p>
        <h3>When nothing can be played</h3>
        <p>Click the [[?stock|stock]] to put a new card on the waste. This costs points and ends your
          [[?streak|streak]].</p>
        <p>See also: [[rules|Rules]], [[scoring|Scoring]]</p>`,
    },
    {
      id: 'rules',
      title: 'Rules',
      html: `
        <ul>
          <li>Play a card that is <b>one rank higher or lower</b> than the top of the waste. On a 7 you
            can play a 6 or an 8.</li>
          <li>The King and the Ace are neighbours, so either can go on the other.</li>
          <li>Suits do not matter.</li>
          <li>Only face-up cards with nothing on top of them can be played.</li>
          <li>You go through the stock once.</li>
        </ul>
        <p>You win when all three peaks are cleared. The game is over when the stock is empty and no
          card can be played.</p>`,
    },
    {
      id: 'scoring',
      title: 'Scoring',
      html: `
        <p>The first card of a [[?streak|streak]] scores 1 point, the second 2, the third 3, and so on.
          A streak of five is worth 15 points, and one of ten is worth 55.</p>
        <table>
          <tr><th scope="col">Points</th><th scope="col">For</th></tr>
          <tr><td>+1, +2, +3…</td><td>Each card played in a streak</td></tr>
          <tr><td>${signed(PEAK_BONUS)}</td><td>Reaching the top of the first peak, and of the
            second</td></tr>
          <tr><td>${signed(LAST_PEAK_BONUS)}</td><td>Reaching the top of the third</td></tr>
          <tr><td>${signed(DRAW_SCORE)}</td><td>Each card turned up from the stock</td></tr>
          <tr><td>${signed(LEFT_OVER_SCORE)}</td><td>Each card still in the peaks when the game
            ends</td></tr>
        </table>
        <p>The score can drop below zero. Undoing a move takes back its points, and restores the
          streak.</p>`,
    },
    {
      id: 'options',
      title: 'Options',
      html: `
        <p>TriPeaks has no options of its own. For the timer, the status bar and outline dragging, see
          [[appearance|Changing How It Looks]].</p>`,
    },
    {
      id: 'strategy',
      title: 'Strategy and Hints',
      html: `
        <ul>
          <li>Look ahead before you play. Going 7, 8, 7, 6 clears more than going straight to the
            6.</li>
          <li>Given a choice, play the card that turns up another.</li>
          <li>One long streak beats several short ones, so save cards that could join two sequences
            together.</li>
          <li>The King and Ace let a streak carry on round the corner. Watch for Queen, King, Ace,
            2.</li>
          <li>Turning up a card costs less than a ruined streak, but check the whole board
            first.</li>
        </ul>`,
    },
  ],
  terms: {
    streak: 'Cards played one after another without turning up a card from the stock.',
    stock: 'The face-down cards left over from the deal, turned up one at a time.',
  },
}
