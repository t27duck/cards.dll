import { describe, expect, it } from 'vitest'
import { budgetCells, display } from '../../src/ui/sheet.js'

/** @param {Record<string, string>} cells @param {string} address */
const shown = (cells, address) => display(new Map(Object.entries(cells)), address)

describe('the boss key spreadsheet', () => {
  it('adds up the budget, and again when a number changes', () => {
    const cells = budgetCells([])
    expect(display(cells, 'E5')).toBe('560,300')
    expect(display(cells, 'G5')).toBe('1,700')
    expect(display(cells, 'H5')).toBe('0.3%')
    cells.set('B5', '184251')
    expect(display(cells, 'E5')).toBe('560,301')
  })

  it('lists the figures it is given under the budget', () => {
    const cells = budgetCells([['Close rate', '43%']])
    expect([...cells.values()]).toEqual(expect.arrayContaining(['Close rate', '43%']))
  })

  it('works out arithmetic in the usual order', () => {
    expect(shown({ A20: '=2+3*4' }, 'A20')).toBe('14')
    expect(shown({ A20: '=(2+3)*-4/2' }, 'A20')).toBe('-10')
    expect(shown({ A20: '=10-2-3' }, 'A20')).toBe('5')
    expect(shown({ A20: '=b20*2', B20: '1.5' }, 'A20')).toBe('3')
  })

  it('passes over text in a sum', () => {
    expect(shown({ A20: '=SUM(B20:C21)', B20: '1', C20: 'n/a', C21: '2' }, 'A20')).toBe('3')
  })

  it('shows an error in place of a formula that cannot be worked out', () => {
    expect(shown({ A20: '=A21', A21: '=A20' }, 'A20')).toBe('#CIRC!')
    expect(shown({ A20: '=1/0' }, 'A20')).toBe('#DIV/0!')
    expect(shown({ A20: '=B20+1', B20: 'text' }, 'A20')).toBe('#VALUE!')
    for (const text of ['=', '=1+', '=FOO(1)', '=A99', '=1 2', '=SUM(A1']) {
      expect(shown({ B20: text }, 'B20'), text).toBe('#NAME?')
    }
  })
})
