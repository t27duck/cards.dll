/**
 * Crazy Eights' Help. See `book.js` for the link shorthand.
 */

/** @type {import('./book.js').GameHelp} */
export const eightsHelp = {
  topics: [
    {
      id: 'overview',
      title: 'Overview',
      html: `
        <p>Crazy Eights is a game for four players: you, and three that the computer plays. Match the last
          card on the [[?discards|discard pile]], and try to be the first with no cards left. The first
          player to reach 200 points wins.</p>
        <p>Your hand is along the bottom. Pauline sits on your left, Michele across the table and Ben on
          your right. The number by each name is how many cards they hold. Play goes round clockwise.</p>
        <p>See also: [[playing|How to Play]], [[rules|Rules]], [[scoring|Scoring]]</p>`,
    },
    {
      id: 'playing',
      title: 'How to Play',
      html: `
        <h3>To play a card</h3>
        <p>When it is your turn, click a card. You can also drag it to the [[?discards|discard pile]]. If
          the card does not match, the status bar says what would.</p>
        <h3>To draw a card</h3>
        <p>If you have nothing to play, click the [[?stock|stock]]. The card you draw stands up out of your
          hand. If you still cannot play after three, you pass without having to do anything.</p>
        <h3>To call a suit</h3>
        <p>When you play an 8, choose the suit you want from the window that opens. <b>Take Back</b> puts
          the 8 back in your hand. The suit called is shown under the discard pile.</p>
        <h3>To see the scores</h3>
        <p>The score sheet opens after every hand. To see it at any other time, choose <b>Score Sheet</b>
          from the Game menu, or press <kbd>F9</kbd>.</p>
        <p>There is no Undo in Crazy Eights, as you would have seen what the others played.</p>
        <p>See also: [[moving|Moving Cards]], [[rules|Rules]]</p>`,
    },
    {
      id: 'rules',
      title: 'Rules',
      html: `
        <ul>
          <li>Everyone is dealt five cards. You start the first hand, Pauline the second, and so on
            round the table.</li>
          <li>Play a card of the same <b>suit</b> or the same <b>rank</b> as the last one.</li>
          <li>An <b>8</b> can go on anything. Whoever plays it calls a suit, and the next card must be of
            that suit, or another 8.</li>
          <li>You can only draw when you have nothing to play. An 8 counts as something to play.</li>
          <li>Draw until you can play, up to three cards. If you still cannot, you pass.</li>
          <li>When the stock runs out, the discards are shuffled to make a new one. The last card played
            stays where it is.</li>
        </ul>
        <p>The hand ends when somebody plays their last card. It also ends if nobody can play and there is
          nothing left to draw.</p>`,
    },
    {
      id: 'scoring',
      title: 'Scoring',
      html: `
        <p>Whoever goes out scores for the cards everybody else is left with:</p>
        <table>
          <tr><th scope="col">Card</th><th scope="col">Points</th></tr>
          <tr><td>Each 8</td><td>50</td></tr>
          <tr><td>Each King, Queen or Jack</td><td>10</td></tr>
          <tr><td>Each Ace</td><td>1</td></tr>
          <tr><td>Anything else</td><td>Its number</td></tr>
        </table>
        <h3>If nobody can play</h3>
        <p>The hand worth least wins, and scores the difference between it and each of the others.</p>
        <h3>The end of the game</h3>
        <p>The game is over after a hand that takes anyone to 200 points or more. The highest score wins, and
          a tie for the highest counts as a win for you.</p>`,
    },
    {
      id: 'options',
      title: 'Options',
      html: `
        <p>Choose <b>Options</b> from the Game menu.</p>
        <dl>
          <dt>Speed of play</dt>
          <dd>How long the other players take over their turns. You can change this in the middle of a
            game.</dd>
        </dl>
        <p>For the timer, the status bar and outline dragging, see
          [[appearance|Changing How It Looks]].</p>`,
    },
    {
      id: 'strategy',
      title: 'Strategy and Hints',
      html: `
        <ul>
          <li>Keep an 8 for when nothing else will go. It saves you from drawing.</li>
          <li>Do not keep it too long. Once somebody is down to a card or two, being caught with an 8 gives
            them 50 points.</li>
          <li>Call the suit you hold most of.</li>
          <li>With a choice of cards, play Kings, Queens and Jacks early. They cost the most after the
            8s.</li>
          <li>When a player draws, remember the suit. They had none of it, so it is a good one to go back
            to when they are nearly out.</li>
          <li>Matching by rank is how you change the suit without an 8.</li>
        </ul>`,
    },
  ],
  terms: {
    discards: 'The face-up pile in the middle of the table. Its top card is the one to match.',
    stock: 'The face-down pile beside the discards, which you draw from when you have nothing to play.',
  },
}
