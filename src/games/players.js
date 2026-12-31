/**
 * What the games against the computer have in common: who is at the table, how fast they play,
 * and how the things they do are put into words.
 */
import { field, fieldset } from '../ui/dialogs.js'

/** By seat, clockwise from the player. The names are the ones Windows gave them in Hearts. */
export const PLAYERS = ['You', 'Pauline', 'Michele', 'Ben']

/** @typedef {'slow'|'normal'|'fast'} Speed */

/** @param {string} speed @returns {Speed} */
export const speedOf = (speed) => (speed === 'slow' || speed === 'fast' ? speed : 'normal')

/** The Options dialog's choice of speed. @param {string} speed the one in force */
export const speedFieldset = (speed) =>
  fieldset('Speed of play', [
    field('radio', 'speed', 'Slow', speedOf(speed) === 'slow', 'slow'),
    field('radio', 'speed', 'Normal', speedOf(speed) === 'normal', 'normal'),
    field('radio', 'speed', 'Fast', speedOf(speed) === 'fast', 'fast'),
  ])

/** @param {number} seat @param {string} verb as others do it, such as `plays` @param {string} mine as you do */
export const does = (seat, verb, mine) => `${PLAYERS[seat]} ${seat === 0 ? mine : verb}`

/** @param {number} count */
export const pointsWord = (count) => `${count} ${count === 1 ? 'point' : 'points'}`

/**
 * How a game the player lost came out.
 * @param {number[]} scores by seat
 * @param {number} best the winning score
 */
export function lossWords(scores, best) {
  const winners = PLAYERS.filter((_, seat) => scores[seat] === best)
  const names = winners.length > 1 ? `${winners.slice(0, -1).join(', ')} and ${winners.at(-1)} win` : `${winners[0]} wins`
  return `${names} with ${pointsWord(best)}. You have ${scores[0]}. Deal again?`
}
