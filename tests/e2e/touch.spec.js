import { expect, test } from '@playwright/test'
import { cardPoint, drawCard, gameState, openMenuItem, pilePoint } from './helpers.js'

/** What a phone has and a desktop does not. */
test.skip(({ hasTouch }) => !hasTouch, 'needs a touch screen')

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const seen = { buzzes: /** @type {any[]} */ ([]), held: 0, watcher: /** @type {any} */ (null) }
    Object.assign(globalThis, { seen })
    navigator.vibrate = (pattern) => Boolean(seen.buzzes.push(pattern))
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          seen.held++
          const sentinel = new EventTarget()
          return Object.assign(sentinel, { release: async () => void seen.held-- })
        },
      },
    })
    window.CloseWatcher = class extends CloseWatcher {
      constructor() {
        super()
        seen.watcher = this
      }
    }
  })
  await page.goto('/')
  await expect(page.locator('.card')).toHaveCount(52)
})

/** @param {import('@playwright/test').Page} page */
const seen = (page) => page.evaluate(() => /** @type {any} */ (globalThis).seen)
/** As the phone's Back gesture does. @param {import('@playwright/test').Page} page */
const goBack = (page) => page.evaluate(() => /** @type {any} */ (globalThis).seen.watcher.requestClose())

test('Undo takes a move back, and is greyed with nothing to undo', async ({ page }) => {
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeDisabled()
  await drawCard(page)
  expect((await gameState(page)).waste).toHaveLength(1)
  await undo.tap()
  expect((await gameState(page)).waste).toHaveLength(0)
  await expect(undo).toBeDisabled()
})

test('New Game asks before giving up a game under way', async ({ page }) => {
  const deal = page.getByRole('button', { name: 'New Game' })
  const first = (await gameState(page)).gameNumber
  await deal.tap()
  const second = (await gameState(page)).gameNumber
  expect(second).not.toBe(first)

  await drawCard(page)
  await deal.tap()
  await page.getByRole('button', { name: 'Cancel' }).tap()
  expect((await gameState(page)).gameNumber).toBe(second)

  await deal.tap()
  await page.getByRole('button', { name: 'Deal', exact: true }).tap()
  await expect.poll(async () => (await gameState(page)).gameNumber).not.toBe(second)
})

test('games against other players have no Undo button', async ({ page }) => {
  await page.getByRole('menuitem', { name: 'Play', exact: true }).tap()
  await page.getByRole('menuitemradio', { name: 'Hearts' }).tap()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'New Game' })).toBeVisible()
})

test('Back closes an open menu, then Help', async ({ page }) => {
  await page.getByRole('menuitem', { name: 'Game', exact: true }).tap()
  await expect(page.locator('.menu')).toBeVisible()
  await goBack(page)
  await expect(page.locator('.menu')).toHaveCount(0)

  await openMenuItem(page, 'Help', 'Contents')
  await expect(page.locator('.help')).toBeVisible()
  await goBack(page)
  await expect(page.locator('.help')).toBeHidden()
})

test('buzzes as a card lands and when it cannot, unless turned off', async ({ page }) => {
  await drawCard(page)
  expect((await seen(page)).buzzes).toEqual([15])

  // Onto a column the rules say it cannot go on.
  const move = await page.evaluate(() => {
    const { state, variant } = globalThis.solitaire
    const column = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'].find((id) => !variant.canMove(state, 'waste', id, 1))
    return { card: state.waste.at(-1).id, column: column ?? 't0' }
  })
  const from = await cardPoint(page, move.card)
  const to = await pilePoint(page, move.column)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.mouse.up()
  expect((await seen(page)).buzzes).toEqual([15, [15, 60, 15]])

  await openMenuItem(page, 'Game', 'Options…')
  await page.getByLabel('Vibrate').uncheck()
  await page.getByRole('button', { name: 'OK' }).tap()
  // Gone, not just closed: the options are saved as it goes.
  await expect(page.locator('.dialog')).toHaveCount(0)
  await drawCard(page)
  expect((await seen(page)).buzzes).toHaveLength(2)
})

test('keeps the screen on during a game, until the player has gone', async ({ page }) => {
  await page.clock.install()
  expect((await seen(page)).held).toBe(0)
  await drawCard(page)
  await expect.poll(async () => (await seen(page)).held).toBe(1)
  await page.clock.runFor(4 * 60 * 1000)
  expect((await seen(page)).held).toBe(1)
  await page.clock.runFor(2 * 60 * 1000)
  expect((await seen(page)).held).toBe(0)
})
