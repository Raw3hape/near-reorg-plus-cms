import { describe, expect, it } from 'vitest'
import { cleanTakeaways } from '@/lib/blog/takeaways'

// Takeaways are optional: blank lines and the editor's placeholder text are not takeaways, so a post page leaves its box out.
describe('takeaways (site)', () => {
  it('drops blank and placeholder lines, keeps real ones, at most three', () => {
    const placeholders = ['', '   ', 'A key point in one line (This is optional)', 'A key point, in one line (optional)', 'Another key point', 'a key point']
    expect(cleanTakeaways([...placeholders, 'Real one.', 'A key point about sharding', 'Third', 'Fourth'])).toEqual(['Real one.', 'A key point about sharding', 'Third'])
    expect(cleanTakeaways(placeholders)).toEqual([])
  })
})
