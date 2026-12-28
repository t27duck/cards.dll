/**
 * Puts a game's Help together: its own topics, then the ones every game shares.
 *
 * Nothing here touches the DOM, so the tests can read every topic and follow every link.
 *
 * Topics are HTML with two pieces of shorthand, which the help window turns into links:
 *
 * - `[[topic-id|words]]` jumps to another topic.
 * - `[[?term-id|words]]` pops up a definition.
 */
import { SHARED_TERMS, SHARED_TOPICS } from './shared.js'

/**
 * @typedef {object} HelpTopic
 * @property {string} id unique across the game's topics and the shared ones
 * @property {string} title
 * @property {string} html
 */

/**
 * What a game adds to Help.
 * @typedef {object} GameHelp
 * @property {HelpTopic[]} topics in reading order
 * @property {Record<string, string>} [terms] definitions, for words the shared ones lack or that
 *   mean something particular in this game
 */

/**
 * @typedef {object} HelpBook
 * @property {string} title
 * @property {HelpTopic[]} topics in the order the browse buttons walk them, contents first
 * @property {Record<string, string>} terms
 */

export const CONTENTS = 'contents'

const LINK = /\[\[(\??)([\w-]+)\|([^\]]+)\]\]/g

/** @param {HelpTopic[]} topics */
const list = (topics) =>
  `<ul class="help__topics">${topics.map(({ id, title }) => `<li>[[${id}|${title}]]</li>`).join('')}</ul>`

/**
 * @param {Pick<import('../games/variant.js').Variant, 'name'|'blurb'|'help'>} variant
 * @returns {HelpBook}
 */
export function buildBook({ name, blurb, help }) {
  const contents = {
    id: CONTENTS,
    title: 'Contents',
    html:
      `<p>${blurb}</p>` +
      `<h3>${name}</h3>${list(help.topics)}` +
      `<h3>Every Game</h3>${list(SHARED_TOPICS)}`,
  }
  return {
    title: `${name} Help`,
    topics: [contents, ...help.topics, ...SHARED_TOPICS],
    terms: { ...SHARED_TERMS, ...help.terms },
  }
}

/**
 * Every link in a topic, in order.
 * @param {string} html
 * @returns {{ popup: boolean, id: string }[]}
 */
export function linksIn(html) {
  return [...html.matchAll(LINK)].map(([, mark, id]) => ({ popup: mark === '?', id }))
}

/**
 * Writes the link shorthand out as HTML.
 * @param {string} html
 */
export function expandLinks(html) {
  // Anchors rather than buttons, because a button cannot wrap from one line onto the next.
  return html.replace(LINK, (_, mark, id, words) =>
    mark
      ? `<a class="help__term" href="#" role="button" data-term="${id}">${words}</a>`
      : `<a class="help__link" href="#" data-topic="${id}">${words}</a>`,
  )
}
