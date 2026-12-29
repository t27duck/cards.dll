/**
 * Hearts' Help. See `book.js` for the link shorthand.
 */

/** @type {import('./book.js').GameHelp} */
export const heartsHelp = {
  topics: [
    {
      id: 'overview',
      title: 'Overview',
      html: `
        <p>Hearts is a game of [[?trick|tricks]] for four players: you, and three that the computer plays.
          Every Heart you take costs you a point and the Queen of Spades costs 13. The lowest score
          wins.</p>
        <p>Your hand is along the bottom. Pauline sits on your left, Michele across the table and Ben on
          your right. Play goes round clockwise.</p>
        <p>See also: [[playing|How to Play]], [[rules|Rules]], [[scoring|Scoring]]</p>`,
    },
    {
      id: 'playing',
      title: 'How to Play',
      html: `
        <h3>To pass cards</h3>
        <p>Before most hands you pass three cards to another player. Click three cards, then click the
          <b>Pass</b> button above your hand. Click a card again to put it back.</p>
        <p>The cards passed to you stand up out of your hand. Click <b>OK</b> to start playing.</p>
        <h3>To play a card</h3>
        <p>When it is your turn, click a card. You can also drag it to the middle of the table. If the card
          is not allowed, the status bar says why.</p>
        <h3>To see the scores</h3>
        <p>The score sheet opens after every hand. To see it at any other time, choose <b>Score Sheet</b>
          from the Game menu, or press <kbd>F9</kbd>.</p>
        <p>There is no Undo in Hearts, as you would have seen what the others played.</p>
        <p>See also: [[moving|Moving Cards]], [[rules|Rules]]</p>`,
    },
    {
      id: 'rules',
      title: 'Rules',
      html: `
        <h3>Passing</h3>
        <p>You pass to the left on the first hand, to the right on the second and across the table on the
          third. On the fourth nobody passes. Then it starts again.</p>
        <h3>Playing</h3>
        <ul>
          <li>Whoever has the 2 of Clubs leads it to the first trick.</li>
          <li>You must <b>follow suit</b> if you can. If you cannot, you can play any card.</li>
          <li>The highest card of the suit led takes the trick, and whoever played it leads the next. Aces
            are high.</li>
          <li>You cannot play a Heart or the Queen of Spades on the first trick.</li>
          <li>You cannot lead a Heart until Hearts are [[?broken|broken]].</li>
        </ul>
        <p>The last two rules give way if you have nothing else to play.</p>`,
    },
    {
      id: 'scoring',
      title: 'Scoring',
      html: `
        <p>At the end of each hand you score for the cards in the tricks you took:</p>
        <table>
          <tr><th scope="col">Card</th><th scope="col">Points</th></tr>
          <tr><td>Each Heart</td><td>1</td></tr>
          <tr><td>The Queen of Spades</td><td>13</td></tr>
          <tr><td>Anything else</td><td>0</td></tr>
        </table>
        <h3>Shooting the moon</h3>
        <p>If you take all 13 Hearts and the Queen of Spades, you score nothing and everybody else scores
          26. The others can do it too.</p>
        <h3>The end of the game</h3>
        <p>The game is over after a hand that takes anyone to 100 points or more. The lowest score wins, and
          a tie for the lowest counts as a win for you.</p>`,
    },
    {
      id: 'options',
      title: 'Options',
      html: `
        <p>Choose <b>Options</b> from the Game menu.</p>
        <dl>
          <dt>Speed of play</dt>
          <dd>How long the other players take over a card, and how long a finished trick stays on the table.
            You can change this in the middle of a game.</dd>
        </dl>
        <p>For the timer, the status bar and outline dragging, see
          [[appearance|Changing How It Looks]].</p>`,
    },
    {
      id: 'strategy',
      title: 'Strategy and Hints',
      html: `
        <ul>
          <li>Keep track of whether the Queen of Spades has been played, and whether Hearts are broken.</li>
          <li>Pass on the Ace, King and Queen of Spades unless you have plenty of lower Spades to go with
            them.</li>
          <li>Getting rid of a whole suit is useful. When it is led, you can throw a Heart or the Queen on
            somebody else.</li>
          <li>Play your high cards early, while tricks are likely to be free of points.</li>
          <li>When a player does not follow suit, remember it. They can throw points on that suit from then
            on.</li>
          <li>Watch for one player taking all the points. Take a trick with a Heart in it yourself, and they
            cannot shoot the moon.</li>
        </ul>`,
    },
  ],
  terms: {
    trick: 'Four cards, one from each player. The highest card of the suit that was led takes it.',
    broken: 'Hearts are broken once somebody has played a Heart. Until then nobody can lead one, unless they have nothing else.',
  },
}
