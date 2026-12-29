/**
 * Cruel's Help. See `book.js` for the link shorthand.
 */

/** @type {import('./book.js').GameHelp} */
export const cruelHelp = {
  topics: [
    {
      id: 'overview',
      title: 'Overview',
      html: `
        <p>In Cruel you move cards from twelve [[?stack|stacks]] up to four
          [[?foundation|foundations]], one for each suit. When you run out of moves, you can deal the
          stacks again.</p>
        <p>The board has three parts:</p>
        <ul>
          <li>Four foundations at the top, which start with the Aces already in place.</li>
          <li>The <b>Deal</b> button to the right of them.</li>
          <li>Twelve stacks below, of four cards each. Only the top card of a stack shows.</li>
        </ul>
        <p>See also: [[playing|How to Play]], [[rules|Rules]]</p>`,
    },
    {
      id: 'playing',
      title: 'How to Play',
      html: `
        <h3>To move a card</h3>
        <p>Drag the top card of a [[?stack|stack]] to its foundation, or to another stack whose top card
          is the next one up in the same suit.</p>
        <h3>To send a card to its foundation quickly</h3>
        <p>Double-click or right-click it.</p>
        <h3>When you run out of moves</h3>
        <p>Click the <b>Deal</b> button on the board. See [[redealing|Dealing the Stacks Again]].</p>
        <p>The <b>Deal</b> command in the Game menu is different: it gives up this game and starts a new
          one.</p>
        <p>See also: [[moving|Moving Cards]], [[rules|Rules]]</p>`,
    },
    {
      id: 'rules',
      title: 'Rules',
      html: `
        <ul>
          <li>Only the top card of a stack can move, and only one card at a time.</li>
          <li>Foundations build <b>up</b> in <b>one suit</b>. The 2 of Spades goes on the Ace of
            Spades.</li>
          <li>Stacks build <b>down</b> in <b>one suit</b>. The 10 of Hearts goes on the Jack of
            Hearts.</li>
          <li>Nothing can go on an empty stack.</li>
          <li>A card on a foundation stays there, unless you undo.</li>
          <li>You can deal the stacks again as many times as you like.</li>
        </ul>
        <p>You win when every stack is empty. The game is lost when no card can move and dealing again
          would change nothing.</p>`,
    },
    {
      id: 'redealing',
      title: 'Dealing the Stacks Again',
      html: `
        <p>The <b>Deal</b> button gathers up the stacks in order, from the top left to the bottom right,
          and lays them out again in fours. The cards are not shuffled.</p>
        <p>Cards that were next to each other stay in the same order. If you had put the 5, 4 and 3 of
          Diamonds together, they are still together afterwards, though they may be split between one
          stack and the next.</p>
        <p>As cards leave the stacks, the ones after them move up to fill the gaps. That is what brings
          different cards to the top. If there are not enough cards to go round, the last stacks are left
          short or empty.</p>
        <p>If you have not moved a card since the last deal, the button does nothing.</p>`,
    },
    {
      id: 'scoring',
      title: 'Scoring',
      html: `
        <p>Your score is the number of cards left in the stacks. It starts at 48 and drops by one for each
          card you send to a foundation. A win scores 0.</p>
        <p>Your [[statistics|statistics]] keep your lowest score as the best, whether or not you won.</p>`,
    },
    {
      id: 'options',
      title: 'Options',
      html: `
        <p>Cruel has no options of its own. For the timer, the status bar and outline dragging, see
          [[appearance|Changing How It Looks]].</p>`,
    },
    {
      id: 'strategy',
      title: 'Strategy and Hints',
      html: `
        <ul>
          <li>Move cards to the foundations as soon as you can.</li>
          <li>When moving cards between stacks, start with the higher ones and work down. Put the 9 on the
            10 before the 8 on the 9.</li>
          <li>Cards you have put together stay in order when you deal again, which makes them easier to
            send to the foundations later.</li>
          <li>A move near the top left changes more of the next deal than one near the bottom right, as
            every stack after it shifts.</li>
          <li>You do not have to make every move you see. If a deal turns out badly, undo it and try
            leaving one out.</li>
        </ul>`,
    },
  ],
  terms: {
    stack: 'One of the twelve piles on the main part of the board. Only its top card shows, and only that card can move.',
  },
}
