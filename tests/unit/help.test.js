import { describe, expect, it } from 'vitest'
import { VARIANTS } from '../../src/games/index.js'
import { freecellHelp } from '../../src/help/freecell.js'
import { CONTENTS, buildBook, expandLinks, linksIn } from '../../src/help/book.js'

describe.each(VARIANTS.map((variant) => ({ name: variant.name, variant })))('$name help', ({ variant }) => {
  const book = buildBook(variant)
  const ids = book.topics.map((topic) => topic.id)

  it('opens on the contents and names each topic once', () => {
    expect(ids[0]).toBe(CONTENTS)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('has no broken links', () => {
    for (const topic of book.topics) {
      for (const { popup, id } of linksIn(topic.html)) {
        const known = popup ? Object.keys(book.terms) : ids
        expect(known, `${topic.id} links to ${id}`).toContain(id)
      }
      // Shorthand with a slip in it would be shown to the player as it stands.
      expect(expandLinks(topic.html), topic.id).not.toMatch(/\[\[|\]\]/)
    }
  })

  it('lists every topic in the contents', () => {
    const listed = linksIn(book.topics[0].html).map((link) => link.id)
    expect(listed).toEqual(ids.slice(1))
  })

  it('covers what the menu and the other games lead a player to expect', () => {
    for (const id of ['overview', 'playing', 'rules', 'options', 'strategy']) expect(ids).toContain(id)
  })
})

it('writes links and definitions out as different things', () => {
  expect(expandLinks('[[rules|Rules]]')).toContain('data-topic="rules"')
  expect(expandLinks('[[?stock|stock]]')).toContain('data-term="stock"')
})

it("works out FreeCell's table of how many cards can move", () => {
  const runs = freecellHelp.topics.find((topic) => topic.id === 'runs')?.html ?? ''
  expect(runs).toContain('<tr><td>4</td><td>5</td><td>10</td><td>20</td></tr>')
  expect(runs).toContain('<tr><td>0</td><td>1</td><td>2</td><td>4</td></tr>')
})
