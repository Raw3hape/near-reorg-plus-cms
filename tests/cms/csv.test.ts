import { describe, expect, it } from 'vitest'
import { csvCell, toCsv } from '@/cms/lib/csv'

describe('csv', () => {
  it('quotes every cell and doubles inner quotes', () => {
    expect(csvCell('plain')).toBe('"plain"')
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"')
    expect(csvCell(null)).toBe('""')
    expect(csvCell(3)).toBe('"3"')
  })

  it('keeps line breaks inside the cell', () => {
    expect(csvCell('one\ntwo')).toBe('"one\ntwo"')
  })

  it('neutralizes anything a spreadsheet would run as a formula', () => {
    for (const evil of ['=HYPERLINK("http://evil","x")', '+1+1', '-2+3', '@SUM(A1)', '\t=1', '\r=1', '=cmd|\' /C calc\'!A0']) {
      const cell = csvCell(evil)
      expect(cell.startsWith(`"'`), evil).toBe(true)
    }
    // not at the start: harmless text, left as is
    expect(csvCell('a = b')).toBe('"a = b"')
    expect(csvCell('ada@example.com')).toBe('"ada@example.com"')
  })

  it('drops NUL', () => {
    expect(csvCell('a\u0000b')).toBe('"ab"')
  })

  it('starts with a byte order mark and ends rows with CRLF', () => {
    const out = toCsv(['A', 'B'], [['1', 'x,y']])
    expect(out.charCodeAt(0)).toBe(0xfeff)
    expect(out.slice(1)).toBe('"A","B"\r\n"1","x,y"\r\n')
  })
})
