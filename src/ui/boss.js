/**
 * The boss key: a dull spreadsheet that covers the game at one press, and uncovers it at the next.
 *
 * It is a modal `<dialog>`, which puts it above everything else on the page -- Help, and any dialog
 * already open -- and leaves all of that unusable until it goes. While it is up it takes every key
 * before anything else hears it, so F2 edits a cell rather than dealing. The game pauses itself:
 * see `onOpen` and `onClose`.
 */
import icon from '../assets/ui/spreadsheet.svg'
import { COLUMNS, HEADING_ROWS, ROW_COUNT, budgetCells, display } from './sheet.js'

const FILE_NAME = 'Q3_BUDGET.XLS'
const FACE = '#c0c0c0'

/** Keys the browser would answer itself, or that would close the dialog. */
const SWALLOWED = ['F1', 'F3', 'F6', 'F7', 'F9', 'F10', 'Alt', 'Escape', ' ']

/** @type {Record<string, [number, number]>} columns and rows each key moves by */
const MOVES = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  PageUp: [0, -15],
  PageDown: [0, 15],
}

/**
 * @param {object} options
 * @param {() => [string, string][]} options.getFigures the player's own numbers, suitably worded
 * @param {() => void} options.onOpen
 * @param {() => void} options.onClose
 */
export function createBossKey({ getFigures, onOpen, onClose }) {
  // Fetched now, so that it is there the instant it is needed.
  new Image().src = icon

  /** @type {Map<string, string>} */
  let cells = new Map()
  let column = 0
  let row = 1
  let editing = false
  /** Puts the tab back as it was. @type {(() => void)|null} */
  let restorePage = null

  const root = document.createElement('dialog')
  root.className = 'boss'
  root.setAttribute('aria-label', FILE_NAME)
  root.innerHTML = `
    <div class="titlebar">
      <img class="titlebar__icon" src="${icon}" alt="" width="16" height="16" />
      <span class="titlebar__text">${FILE_NAME}</span>
      <span class="titlebar__buttons">
        <button type="button" class="titlebar__button titlebar__button--minimise" aria-label="Minimise"></button>
        <span class="titlebar__button titlebar__button--restore" aria-hidden="true"></span>
        <button type="button" class="titlebar__button titlebar__button--close" aria-label="Close"></button>
      </span>
    </div>
    <div class="boss__menus" aria-hidden="true">
      ${['File', 'Edit', 'View', 'Insert', 'Format', 'Tools', 'Data'].map((name) => `<span>${name}</span>`).join('')}
    </div>
    <div class="boss__formula">
      <output class="boss__address"></output>
      <input class="boss__input" aria-label="Formula" autocomplete="off" spellcheck="false" />
    </div>
    <div class="boss__scroller">
      <table class="boss__grid" role="grid" tabindex="0" aria-label="Q3 budget">
        <thead><tr><th></th>${[...COLUMNS].map((name) => `<th>${name}</th>`).join('')}</tr></thead>
        <tbody></tbody>
      </table>
    </div>
    <div class="boss__tabs" aria-hidden="true"><span>Q3</span><span>Q2</span><span>Assumptions</span></div>
    <div class="statusbar" aria-hidden="true"><span class="statusbar__cell statusbar__cell--wide">Ready</span></div>`

  const input = /** @type {HTMLInputElement} */ (root.querySelector('.boss__input'))
  const addressBox = /** @type {HTMLOutputElement} */ (root.querySelector('.boss__address'))
  const grid = /** @type {HTMLTableElement} */ (root.querySelector('.boss__grid'))

  /** @type {Map<string, HTMLTableCellElement>} */
  const elements = new Map()
  for (let number = 1; number <= ROW_COUNT; number++) {
    const line = grid.tBodies[0].insertRow()
    line.classList.toggle('boss__heading', HEADING_ROWS.includes(number))
    const head = document.createElement('th')
    head.textContent = String(number)
    line.append(head)
    for (const name of COLUMNS) {
      const cell = line.insertCell()
      cell.id = `boss-${name}${number}`
      cell.dataset.address = `${name}${number}`
      elements.set(cell.dataset.address, cell)
    }
  }

  const address = () => `${COLUMNS[column]}${row}`
  const current = () => /** @type {HTMLTableCellElement} */ (elements.get(address()))

  function draw() {
    for (const [name, element] of elements) {
      const text = display(cells, name)
      if (element.textContent !== text) element.textContent = text
      element.classList.toggle('boss__number', /^[-$]*[\d.][\d,.:]*%?$/.test(text))
    }
  }

  /** @param {number} toColumn @param {number} toRow */
  function select(toColumn, toRow) {
    current().removeAttribute('aria-selected')
    column = Math.min(COLUMNS.length - 1, Math.max(0, toColumn))
    row = Math.min(ROW_COUNT, Math.max(1, toRow))
    current().setAttribute('aria-selected', 'true')
    current().scrollIntoView({ block: 'nearest', inline: 'nearest' })
    grid.setAttribute('aria-activedescendant', current().id)
    addressBox.textContent = address()
    input.value = cells.get(address()) ?? ''
  }

  /** @param {boolean} keep whether what was typed goes into the cell */
  function endEdit(keep) {
    if (!editing) return
    editing = false
    if (keep) cells.set(address(), input.value)
    input.value = cells.get(address()) ?? ''
    draw()
  }

  // Focus is what starts an edit and losing it ends one, so a tap on the formula bar will do.
  input.addEventListener('focus', () => {
    editing = true
  })
  input.addEventListener('blur', () => endEdit(true))
  input.addEventListener('input', () => {
    current().textContent = input.value
  })
  grid.addEventListener('click', (event) => {
    const cell = /** @type {Element} */ (event.target).closest('td')
    const name = cell?.dataset.address
    if (!name) return
    grid.focus({ preventScroll: true })
    select(COLUMNS.indexOf(name[0]), Number(name.slice(1)))
  })
  for (const button of root.querySelectorAll('button')) button.addEventListener('click', close)

  /** @param {KeyboardEvent} event */
  function onSheetKey(event) {
    if (event.isComposing) return
    const { key } = event
    if (SWALLOWED.includes(key) && !(key === ' ' && editing)) event.preventDefault()
    if (event.ctrlKey || event.metaKey || event.altKey) return

    if (key === 'Enter' || key === 'Tab') {
      // The window's own buttons keep Enter.
      if (key === 'Enter' && document.activeElement instanceof HTMLButtonElement) return
      event.preventDefault()
      endEdit(true)
      grid.focus({ preventScroll: true })
      const step = event.shiftKey ? -1 : 1
      if (key === 'Enter') select(column, row + step)
      else select(column + step, row)
      return
    }
    if (editing) {
      if (key !== 'Escape') return
      endEdit(false)
      grid.focus({ preventScroll: true })
      return
    }

    const move = MOVES[key]
    if (move) {
      event.preventDefault()
      select(column + move[0], row + move[1])
    } else if (key === 'F2') {
      event.preventDefault()
      input.focus()
    } else if (key === 'Delete' || key === 'Backspace') {
      event.preventDefault()
      cells.delete(address())
      input.value = ''
      draw()
    } else if (key.length === 1 && key !== ' ') {
      // Moving the focus now lets this same key press land in the box.
      input.focus()
      input.value = ''
    }
  }

  // Capturing on the window comes before every other listener, including Help's and the dialogs'.
  window.addEventListener(
    'keydown',
    (event) => {
      const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey
      if (event.key === 'F4' && plain) {
        event.preventDefault()
        event.stopImmediatePropagation()
        // Held down, it would flicker between the two.
        if (event.repeat) return
        if (root.open) close()
        else open()
      } else if (root.open) {
        event.stopImmediatePropagation()
        onSheetKey(event)
      }
    },
    { capture: true },
  )
  window.addEventListener(
    'keyup',
    (event) => {
      if (root.open) event.stopImmediatePropagation()
    },
    { capture: true },
  )

  /** Makes the browser tab, and a phone's status bar, match the disguise. */
  function disguisePage() {
    const { title } = document
    const link = /** @type {HTMLLinkElement} */ (document.querySelector('link[rel="icon"]'))
    const theme = /** @type {HTMLMetaElement} */ (document.querySelector('meta[name="theme-color"]'))
    const { href } = link
    const { content } = theme
    document.title = FILE_NAME
    link.href = icon
    theme.content = FACE
    return () => {
      document.title = title
      link.href = href
      theme.content = content
    }
  }

  function open() {
    if (root.open) return
    const figures = getFigures()
    const fresh = budgetCells(figures)
    if (cells.size === 0) cells = fresh
    else {
      // Whatever was typed last time stays, but the player's numbers have moved on.
      for (const [label] of figures) {
        const at = [...fresh].find(([, text]) => text === label)?.[0]
        if (!at) continue
        const value = `B${at.slice(1)}`
        cells.set(at, label)
        cells.set(value, fresh.get(value) ?? '')
      }
    }
    draw()

    document.getElementById('dialogs')?.append(root)
    root.showModal()
    restorePage = disguisePage()
    grid.focus({ preventScroll: true })
    select(column, row)
    onOpen()
  }

  function close() {
    root.close()
    putAway()
  }

  function putAway() {
    // Already done, or opened again since.
    if (!restorePage || root.open) return
    endEdit(false)
    root.remove()
    restorePage()
    restorePage = null
    onClose()
  }

  // A phone's Back gesture can close it without asking. The event comes a moment after the fact,
  // so `close` does not wait for it.
  root.addEventListener('close', putAway)

  return {
    open,
    get isOpen() {
      return root.open
    },
  }
}
