import { describe, expect, it } from 'vitest'
import { YAW, WIRE, FORM_MS, TURN_MS, yawForming } from '@/components/v7/stack/turn'

// The homepage's Stack turns as it forms (D337): from 12° as the pillar starts to drop to the drawing's own 45° as the last ring outline lands, then
// still (components/v7/stack/turn.ts). D334–D336 turned it with the scroll.
describe('the Stack turn (forming)', () => {
  it('starts counter-turned and rests at the drawing\'s own pose', () => {
    expect(YAW).toEqual({ from: 12, rest: 45 })
  })
  it('is formed when the last ring outline has landed', () => {
    expect(FORM_MS).toBe(WIRE.at + 2 * WIRE.gap + 960)
    expect(FORM_MS).toBe(2240)
  })
  it('turns from 12° to 45° while it forms, one way, smoothly', () => {
    expect(yawForming(null)).toBe(12)
    expect(yawForming(0)).toBe(12)
    let last = yawForming(0)
    for (let ms = 0; ms <= TURN_MS; ms += 20) { const y = yawForming(ms); expect(y).toBeGreaterThanOrEqual(last - 1e-9); expect(y - last).toBeLessThan(1); last = y }
    expect(yawForming(TURN_MS)).toBe(45)
  })
  it('settles into 45° with a long ease-out (D338): nearly there as it forms, slowing to a stop', () => {
    expect(TURN_MS).toBe(FORM_MS + 900)
    const left = 45 - yawForming(FORM_MS)
    expect(left).toBeGreaterThan(0); expect(left).toBeLessThan(3)
    const step = (ms: number) => yawForming(ms + 20) - yawForming(ms)
    expect(step(TURN_MS - 300)).toBeLessThan(step(FORM_MS))
    expect(step(FORM_MS)).toBeLessThan(step(TURN_MS * 0.4))
    expect(step(TURN_MS - 40)).toBeLessThan(0.01)
  })
  it('holds 45° once settled, however long after', () => {
    for (const ms of [TURN_MS + 1, 5000, 60000, 1e7]) expect(yawForming(ms)).toBe(45)
  })
})
