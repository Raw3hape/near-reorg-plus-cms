import { describe, expect, it } from 'vitest'
import { createPostSchema } from '@/cms/lib/posts/schema'

// Takeaways are optional: none is fine, and blank or placeholder lines are not saved as takeaways.
describe('takeaways (CMS)', () => {
  it('are optional', () => {
    expect(createPostSchema.safeParse({ title: 'A post', slug: 'a-post' }).success).toBe(true)
  })
  it('drops blank and placeholder lines', () => {
    const r = createPostSchema.parse({ title: 'A post', slug: 'a-post', takeaways: ['A key point in one line (This is optional)', 'Another key point', 'Real one.'] })
    expect(r.takeaways).toEqual(['Real one.'])
  })
})
