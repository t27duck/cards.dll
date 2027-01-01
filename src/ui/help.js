/**
 * The Help window, after WinHelp: one pane of text, a row of buttons, green links between topics
 * and dotted ones that pop up a definition.
 *
 * Unlike the dialogs it is not modal. It stays open beside the game on a desktop, where it can be
 * dragged and resized, and fills the screen on a phone. While it has focus its keys are its own:
 * none of them reach the game, where F2 would deal and Ctrl+Z would undo.
 */
import { onBack } from './touch.js'
import { CONTENTS, buildBook, expandLinks } from '../help/book.js'

/** @typedef {import('../games/variant.js').Variant} Variant */

/** How much of the title bar has to stay on screen when the window is dragged, in pixels. */
const KEEP_VISIBLE = 60

/**
 * @param {object} options
 * @param {HTMLElement} options.host
 * @param {() => Variant} options.getVariant
 */
export function createHelpWindow({ host, getVariant }) {
  let book = buildBook(getVariant())
  let current = CONTENTS
  /** @type {{ id: string, scroll: number }[]} the topics Back returns through */
  let trail = []
  /** @type {HTMLElement|null} */
  let popup = null
  /** @type {HTMLElement|null} the word the popup defines */
  let popupTerm = null
  /** @type {Element|null} */
  let returnFocus = null

  const root = document.createElement('section')
  root.className = 'help'
  root.hidden = true
  // Focusable, so a click on any part of it takes the keyboard away from the game.
  root.tabIndex = -1
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-labelledby', 'help-title')
  root.innerHTML = `
    <div class="titlebar help__titlebar">
      <span class="titlebar__text" id="help-title"></span>
      <span class="titlebar__buttons">
        <button type="button" class="titlebar__button titlebar__button--close" aria-label="Close Help"></button>
      </span>
    </div>
    <div class="help__toolbar" role="toolbar" aria-label="Help">
      <button type="button" class="button" data-go="contents">Contents</button>
      <button type="button" class="button" data-go="back">Back</button>
      <button type="button" class="button" data-go="previous" aria-label="Previous topic">&lt;&lt;</button>
      <button type="button" class="button" data-go="next" aria-label="Next topic">&gt;&gt;</button>
    </div>
    <div class="help__pane">
      <div class="help__content" tabindex="0" role="document" aria-labelledby="help-heading"></div>
    </div>`

  /** @param {string} selector */
  const find = (selector) => /** @type {HTMLElement} */ (root.querySelector(selector))
  const titlebar = find('.help__titlebar')
  const titleText = find('#help-title')
  const pane = find('.help__pane')
  const content = find('.help__content')
  host.append(root)

  const position = () => book.topics.findIndex((topic) => topic.id === current)

  function closePopup() {
    popup?.remove()
    popup = null
    popupTerm = null
  }

  function render() {
    closePopup()
    const topic = book.topics[position()]
    titleText.textContent = book.title
    content.innerHTML = `<h2 id="help-heading">${topic.title}</h2>${expandLinks(topic.html)}`
    content.scrollTop = 0

    // `aria-disabled` rather than `disabled`, which would drop focus from the button just pressed
    // and leave the next key to the game.
    const at = position()
    const available = {
      contents: current !== CONTENTS,
      back: trail.length > 0,
      previous: at > 0,
      next: at < book.topics.length - 1,
    }
    for (const [name, on] of Object.entries(available)) {
      find(`[data-go="${name}"]`).setAttribute('aria-disabled', String(!on))
    }
  }

  /** @param {string} id */
  function goTo(id) {
    if (id === current || !book.topics.some((topic) => topic.id === id)) return
    trail.push({ id: current, scroll: content.scrollTop })
    current = id
    render()
  }

  function back() {
    const last = trail.pop()
    if (!last) return
    current = last.id
    render()
    content.scrollTop = last.scroll
  }

  /** @param {HTMLElement} term */
  function openPopup(term) {
    closePopup()
    popup = document.createElement('div')
    popup.className = 'help__popup'
    popup.tabIndex = -1
    popup.setAttribute('role', 'note')
    popup.textContent = book.terms[term.dataset.term ?? ''] ?? ''
    popupTerm = term
    pane.append(popup)

    // Under the word, or over it where there is no room, and never off the side.
    const area = pane.getBoundingClientRect()
    const word = term.getClientRects()[0] ?? term.getBoundingClientRect()
    const left = Math.min(word.left - area.left, area.width - popup.offsetWidth - 4)
    const below = word.bottom - area.top + 4
    const above = word.top - area.top - popup.offsetHeight - 4
    popup.style.left = `${Math.max(4, left)}px`
    popup.style.top = `${below + popup.offsetHeight <= area.height || above < 0 ? below : above}px`
    popup.focus({ preventScroll: true })
  }

  /** Whether the window is filling the screen, as the stylesheet has it do on a phone. */
  const isFullScreen = () => getComputedStyle(root).getPropertyValue('--help-full').trim() === '1'

  /**
   * Moves the window, keeping enough of its title bar on screen to drag it back by.
   * @param {number} left
   * @param {number} top
   */
  function place(left, top) {
    const right = window.innerWidth - KEEP_VISIBLE
    const bottom = window.innerHeight - titlebar.offsetHeight
    root.style.left = `${Math.min(Math.max(left, KEEP_VISIBLE - root.offsetWidth), right)}px`
    root.style.top = `${Math.max(0, Math.min(top, bottom))}px`
  }

  /** Stops a phone's Back from closing the window. */
  let releaseBack = () => {}

  /** @param {string} [topicId] */
  function open(topicId = CONTENTS) {
    if (root.hidden) {
      returnFocus = document.activeElement
      root.hidden = false
      releaseBack = onBack(close)
      trail = []
      current = book.topics.some((topic) => topic.id === topicId) ? topicId : CONTENTS
      render()
      // The first time, against the right-hand side; after that, wherever it was left.
      if (!root.style.left) place(window.innerWidth - root.offsetWidth - 16, titlebar.offsetHeight * 3)
      else place(root.offsetLeft, root.offsetTop)
    } else {
      goTo(topicId)
    }
    content.focus({ preventScroll: true })
  }

  function close() {
    if (root.hidden) return
    closePopup()
    releaseBack()
    root.hidden = true
    if (returnFocus instanceof HTMLElement && returnFocus.isConnected) {
      returnFocus.focus({ preventScroll: true })
    }
    returnFocus = null
  }

  // --- pointer ---------------------------------------------------------------------------

  root.addEventListener('click', (event) => {
    const target = /** @type {HTMLElement} */ (event.target)
    if (target.closest('.titlebar__button--close')) {
      close()
      return
    }

    const go = /** @type {HTMLElement|null} */ (target.closest('[data-go]'))
    if (go) {
      if (go.getAttribute('aria-disabled') === 'true') return
      if (go.dataset.go === 'contents') goTo(CONTENTS)
      else if (go.dataset.go === 'back') back()
      else goTo(book.topics[position() + (go.dataset.go === 'next' ? 1 : -1)].id)
      return
    }

    const link = /** @type {HTMLElement|null} */ (target.closest('a'))
    if (!link) return
    event.preventDefault()
    if (link.dataset.term) openPopup(link)
    else if (link.dataset.topic) {
      goTo(link.dataset.topic)
      // The link that had focus went with the old topic.
      content.focus({ preventScroll: true })
    }
  })

  // As in WinHelp, a click anywhere puts a definition away.
  document.addEventListener('pointerdown', closePopup)
  content.addEventListener('scroll', closePopup)

  /** @type {{ x: number, y: number }|null} where on the window it was taken hold of */
  let grip = null
  titlebar.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || isFullScreen()) return
    if (/** @type {Element} */ (event.target).closest('button')) return
    grip = { x: event.clientX - root.offsetLeft, y: event.clientY - root.offsetTop }
    titlebar.setPointerCapture(event.pointerId)
  })
  titlebar.addEventListener('pointermove', (event) => {
    if (grip) place(event.clientX - grip.x, event.clientY - grip.y)
  })
  titlebar.addEventListener('lostpointercapture', () => {
    grip = null
  })

  window.addEventListener('resize', () => {
    if (root.hidden) return
    closePopup()
    if (!isFullScreen()) place(root.offsetLeft, root.offsetTop)
  })

  // --- keys ------------------------------------------------------------------------------

  root.addEventListener('keydown', (event) => {
    event.stopPropagation()

    if (popup && ['Escape', 'Enter', ' '].includes(event.key)) {
      event.preventDefault()
      const term = popupTerm
      closePopup()
      term?.focus({ preventScroll: true })
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'F1') {
      event.preventDefault()
      goTo(CONTENTS)
      content.focus({ preventScroll: true })
    } else if (event.key === ' ' && /** @type {Element} */ (event.target).matches('.help__term')) {
      // A link answers only to Enter, but this one is announced as a button.
      event.preventDefault()
      openPopup(/** @type {HTMLElement} */ (event.target))
    }
  })

  return {
    open,
    close,
    /** Swaps in the current game's topics. Call after switching games. */
    refresh() {
      book = buildBook(getVariant())
      trail = []
      if (position() < 0) current = CONTENTS
      if (!root.hidden) render()
    },
  }
}
