/**
 * Every game the app can play, in the order the Play menu lists them.
 */
import { cruel } from './cruel.js'
import { eights } from './eights.js'
import { freecell } from './freecell.js'
import { golf } from './golf.js'
import { hearts } from './hearts.js'
import { klondike } from './klondike.js'
import { pyramid } from './pyramid.js'
import { spider } from './spider.js'
import { tripeaks } from './tripeaks.js'

/** @typedef {import('./variant.js').Variant} Variant */

/** @type {Variant[]} */
export const VARIANTS = [klondike, spider, pyramid, tripeaks, golf, freecell, cruel, hearts, eights]

/**
 * @param {string} id
 * @returns {Variant} the game with that id, or Klondike for an id this build does not know
 */
export function variantFor(id) {
  return VARIANTS.find((variant) => variant.id === id) ?? klondike
}
