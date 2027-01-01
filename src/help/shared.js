/**
 * The Help topics that hold for every game. See `book.js` for the link shorthand.
 */
import { MAX_GAME_NUMBER } from '../engine/rng.js'

/** @type {import('./book.js').HelpTopic[]} */
export const SHARED_TOPICS = [
  {
    id: 'moving',
    title: 'Moving Cards',
    html: `
      <h3>With a mouse</h3>
      <ul>
        <li>Drag a card to where you want it. To move a [[?run|run]], drag its uppermost card and
          the rest come along.</li>
        <li>Or click a card to select it, then click where it should go.</li>
        <li>Double-click or right-click a card for the game's shortcut, if it has one. In Klondike,
          FreeCell and Cruel that sends the card to a [[?foundation|foundation]].</li>
      </ul>
      <h3>On a touch screen</h3>
      <p>Tap a card, then tap where it should go. Dragging works as well.</p>
      <h3>In games where a card has one place to go</h3>
      <p>In TriPeaks, Golf, Hearts and Crazy Eights, a single click or tap plays the card. So it does
        for a King in Pyramid.</p>
      <h3>Changing your mind</h3>
      <p>Choose <b>Undo</b> from the Game menu, or press <kbd>Ctrl+Z</kbd>. A touch screen has
        an Undo button as well. You can keep going, all
        the way back to the deal. Hearts and Crazy Eights are the games without it.</p>
      <p>See also: [[keyboard|Using the Keyboard]]</p>`,
  },
  {
    id: 'keyboard',
    title: 'Using the Keyboard',
    html: `
      <p>The first arrow key you press brings out a cursor. It goes away when you click or tap the
        board.</p>
      <table>
        <tr><th scope="col">Press</th><th scope="col">To</th></tr>
        <tr><td><kbd>Arrow keys</kbd></td><td>Move around the board. In a column, Up reaches
          through the face-up cards to choose how many to pick up.</td></tr>
        <tr><td><kbd>Space</kbd> or <kbd>Enter</kbd></td><td>Pick cards up, put them down, or use
          the [[?stock|stock]].</td></tr>
        <tr><td><kbd>F</kbd></td><td>Do what a double-click would.</td></tr>
        <tr><td><kbd>Esc</kbd></td><td>Put back the cards you are holding.</td></tr>
        <tr><td><kbd>F1</kbd></td><td>Open Help.</td></tr>
        <tr><td><kbd>F2</kbd></td><td>Deal a new game.</td></tr>
        <tr><td><kbd>F4</kbd></td><td>Hide the game behind a spreadsheet, or bring it back.</td></tr>
        <tr><td><kbd>Ctrl+Z</kbd></td><td>Undo.</td></tr>
        <tr><td><kbd>F10</kbd> or <kbd>Alt</kbd></td><td>Open the menus.</td></tr>
      </table>
      <p>While you are using the Help window, keys work Help and not the game. Press <kbd>Esc</kbd>
        to close it.</p>`,
  },
  {
    id: 'games',
    title: 'Dealing and Choosing Games',
    html: `
      <h3>To deal a new game</h3>
      <p>Choose <b>Deal</b> from the Game menu, or press <kbd>F2</kbd>. On a touch screen, you can tap
        New Game instead. If you had made a move, the
        game you leave counts as a loss in your [[statistics|statistics]].</p>
      <h3>To play a particular deal</h3>
      <p>Choose <b>Select Game</b> from the Game menu and enter a [[?game-number|game number]] from
        1 to ${MAX_GAME_NUMBER.toLocaleString('en-US')}.</p>
      <h3>To play a different game</h3>
      <p>Pick one from the Play menu. The game you leave is kept as it stands, and is waiting when
        you switch back.</p>
      <h3>To look busy</h3>
      <p>Choose <b>Boss Key</b> from the Game menu, press <kbd>F4</kbd>, or use the minimise button.
        A spreadsheet covers the game, which waits. <kbd>F4</kbd> or the spreadsheet's close button
        brings the game back.</p>
      <h3>To stop for a while</h3>
      <p>Just close the page. Your game is saved after every move.</p>`,
  },
  {
    id: 'appearance',
    title: 'Changing How It Looks',
    html: `
      <h3>To change the card backs</h3>
      <p>Choose <b>Deck</b> from the Game menu, pick a design and choose OK. You can do this in the
        middle of a game.</p>
      <h3>Options every game has</h3>
      <p>Choose <b>Options</b> from the Game menu.</p>
      <dl>
        <dt>Timed game</dt>
        <dd>Shows a clock. It starts with your first move and stops while the page is hidden.
          Changing this deals a new game.</dd>
        <dt>Status bar</dt>
        <dd>Shows the score, the time and messages along the bottom of the window.</dd>
        <dt>Outline dragging</dt>
        <dd>Drags an outline in place of the cards themselves.</dd>
        <dt>Large print on small cards</dt>
        <dd>Draws the cards with bigger numbers and suits when they are small, as on a phone. Hearts
          and Crazy Eights always use the ordinary cards.</dd>
        <dt>Vibrate</dt>
        <dd>Gives a short buzz as a card lands, and a double one when it cannot go there. Only on
          devices that can.</dd>
      </dl>`,
  },
  {
    id: 'statistics',
    title: 'Statistics',
    html: `
      <p>Choose <b>Statistics</b> from the Game menu to see how you are doing. Each game keeps
        its own.</p>
      <ul>
        <li>A game counts once you have made a move. Until then you can deal again freely.</li>
        <li>Winning adds to your streak. Dealing again before you win ends it.</li>
        <li>Switching to another game counts for nothing, as your game is kept.</li>
        <li>Best time is only kept for timed games.</li>
      </ul>
      <p>The <b>Reset</b> button clears the statistics for the game you are playing.</p>`,
  },
]

/** @type {Record<string, string>} */
export const SHARED_TERMS = {
  foundation:
    'A pile that is built up in one suit, from the Ace to the King. Filling the foundations wins the game.',
  'game-number':
    'The number a deal is made from. The same number always deals the same cards. The status bar shows it when there is room, and About always does.',
  run: 'Neighbouring cards in a column that are in order, and so can be moved together.',
  stock: 'The face-down pile of cards left over from the deal, which you turn up as you play.',
  waste: 'The face-up pile beside the stock. Only its top card can be played.',
}
