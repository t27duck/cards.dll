/**
 * The figures behind the boss key's spreadsheet: what each cell holds, and enough arithmetic for
 * its totals to follow when a number is changed. No DOM; `boss.js` draws it.
 *
 * A cell holds the text that was typed into it. Text starting with `=` is a formula: numbers, cell
 * references, `+ - * /`, brackets and `SUM(B5:B9)`.
 */

export const COLUMNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export const ROW_COUNT = 60

/** The rows of the budget, whose numbers are money. */
const BUDGET_FIRST = 5
/** Each department's July, August and September, then its budget for the quarter. */
const DEPARTMENTS = /** @type {const} */ ([
  ['Salaries & Wages', 184250, 184250, 191800, 562000],
  ['Contract Labor', 22400, 19850, 26175, 65000],
  ['Office Supplies', 1840, 2215, 1392, 6000],
  ['Travel & Lodging', 8730, 12460, 6915, 25000],
  ['Telephone & Fax', 3105, 3088, 3240, 9500],
  ['Equipment Leases', 11600, 11600, 11600, 34800],
  ['Training', 2500, 0, 4750, 9000],
  ['Postage & Courier', 964, 1120, 887, 3000],
])
const TOTAL_ROW = BUDGET_FIRST + DEPARTMENTS.length
const FIGURES_ROW = TOTAL_ROW + 2

/** Where the variance percentages go. */
const PERCENT_COLUMN = 'H'

/**
 * @param {readonly (readonly [string, string])[]} figures labels and values to list under the budget
 * @returns {Map<string, string>} what the sheet starts with, by address
 */
export function budgetCells(figures) {
  /** @type {Map<string, string>} */
  const cells = new Map()
  /** @param {number} row @param {(string|number)[]} values */
  const fill = (row, values) =>
    values.forEach((value, index) => cells.set(`${COLUMNS[index]}${row}`, String(value)))
  /** @param {number} row */
  const sums = (row) => [`=F${row}-E${row}`, `=G${row}/F${row}`]

  fill(1, ['Q3 Operating Budget'])
  fill(2, ['DRAFT - for review'])
  fill(BUDGET_FIRST - 1, ['Category', 'Jul', 'Aug', 'Sep', 'Q3 Actual', 'Q3 Budget', 'Variance', 'Var %'])
  DEPARTMENTS.forEach(([name, july, august, september, budget], index) => {
    const row = BUDGET_FIRST + index
    fill(row, [name, july, august, september, `=SUM(B${row}:D${row})`, budget, ...sums(row)])
  })
  const total = ['B', 'C', 'D', 'E', 'F'].map(
    (column) => `=SUM(${column}${BUDGET_FIRST}:${column}${TOTAL_ROW - 1})`,
  )
  fill(TOTAL_ROW, ['Total', ...total, ...sums(TOTAL_ROW)])

  fill(FIGURES_ROW, ['Key Indicators'])
  figures.forEach((figure, index) => fill(FIGURES_ROW + 1 + index, [...figure]))
  return cells
}

/** The rows set in bold. */
export const HEADING_ROWS = [1, BUDGET_FIRST - 1, TOTAL_ROW, FIGURES_ROW]

/** A formula that cannot be worked out. Its message is what the cell shows. */
class FormulaError extends Error {}

/**
 * What a cell comes to: a number where it is one, or else its text.
 * @param {Map<string, string>} cells
 * @param {string} address
 * @param {string[]} [trail] the cells already being worked out, to catch one that needs itself
 * @returns {number|string}
 */
function valueOf(cells, address, trail = []) {
  const text = (cells.get(address) ?? '').trim()
  if (!text.startsWith('=')) return text !== '' && Number.isFinite(Number(text)) ? Number(text) : text
  if (trail.includes(address)) throw new FormulaError('#CIRC!')
  return calculate(cells, text.slice(1), [...trail, address])
}

/**
 * @param {Map<string, string>} cells
 * @param {string} formula without its `=`
 * @param {string[]} trail
 * @returns {number}
 */
function calculate(cells, formula, trail) {
  const tokens = formula.toUpperCase().match(/\d+\.?\d*|\.\d+|[A-Z]+\d*|\S/g) ?? []
  let at = 0

  /** @param {string} token */
  const accept = (token) => {
    if (tokens[at] !== token) return false
    at++
    return true
  }
  /** @param {string} token */
  const expect = (token) => {
    if (!accept(token)) throw new FormulaError('#NAME?')
  }
  const address = () => {
    const token = tokens[at++] ?? ''
    const row = Number(token.slice(1))
    if (!/^[A-Z]\d+$/.test(token) || row < 1 || row > ROW_COUNT) throw new FormulaError('#NAME?')
    return { column: COLUMNS.indexOf(token[0]), row }
  }

  /** SUM passes over text, as spreadsheets do. */
  function sum() {
    expect('(')
    const from = address()
    const to = accept(':') ? address() : from
    expect(')')
    let total = 0
    for (let row = Math.min(from.row, to.row); row <= Math.max(from.row, to.row); row++) {
      const last = Math.max(from.column, to.column)
      for (let column = Math.min(from.column, to.column); column <= last; column++) {
        const value = valueOf(cells, `${COLUMNS[column]}${row}`, trail)
        if (typeof value === 'number') total += value
      }
    }
    return total
  }

  /** @returns {number} */
  function factor() {
    if (accept('-')) return -factor()
    if (accept('(')) {
      const inner = expression()
      expect(')')
      return inner
    }
    if (accept('SUM')) return sum()
    if (/^[\d.]/.test(tokens[at] ?? '')) return Number(tokens[at++])
    const { column, row } = address()
    const value = valueOf(cells, `${COLUMNS[column]}${row}`, trail)
    if (value === '') return 0
    if (typeof value !== 'number') throw new FormulaError('#VALUE!')
    return value
  }

  function term() {
    let result = factor()
    for (;;) {
      if (accept('*')) result *= factor()
      else if (accept('/')) {
        const divisor = factor()
        if (divisor === 0) throw new FormulaError('#DIV/0!')
        result /= divisor
      } else return result
    }
  }

  /** @returns {number} */
  function expression() {
    let result = term()
    for (;;) {
      if (accept('+')) result += term()
      else if (accept('-')) result -= term()
      else return result
    }
  }

  const result = expression()
  if (at < tokens.length || !Number.isFinite(result)) throw new FormulaError('#NAME?')
  return result
}

/**
 * What a cell shows.
 * @param {Map<string, string>} cells
 * @param {string} address
 * @returns {string}
 */
export function display(cells, address) {
  try {
    const value = valueOf(cells, address)
    if (typeof value === 'string') return value
    const row = Number(address.slice(1))
    if (row < BUDGET_FIRST || row > TOTAL_ROW) return String(Number(value.toFixed(4)))
    if (address[0] === PERCENT_COLUMN) return `${(value * 100).toFixed(1)}%`
    return value.toLocaleString('en-US', { maximumFractionDigits: 2 })
  } catch (error) {
    if (error instanceof FormulaError) return error.message
    throw error
  }
}
