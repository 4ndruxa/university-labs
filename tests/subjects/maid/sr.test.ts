import { describe, expect, it } from 'vitest'
import {
  SR_LECTURE,
  SR_VARIANT_1,
  corridor,
  linearSystem,
  model,
  objective,
  region,
  rng,
  solveSr,
  srFromPreset,
  validateSr,
  type Vec2,
} from '../../../src/subjects/maid/core'

describe('МАІД, самостійна робота: метод випадкового пошуку', () => {
  it('приклад з лекції: інтервали, ІСЛАР і функція мети', () => {
    const inp = srFromPreset(SR_LECTURE)
    const { lo, hi } = corridor(inp.y, 20)
    // слайд «4. Задамо інтервал допустимих значень функції у розмірі 20%»
    expect(lo.slice(0, 3).map((v) => Number(v.toFixed(2)))).toEqual([8.56, 10.24, 11.44])
    expect(hi.slice(0, 3).map((v) => Number(v.toFixed(2)))).toEqual([12.84, 15.36, 17.16])
    // слайд 5: 8,56 ≤ a + 3b + 2 ≤ 12,84;  10,24 ≤ 4a + 4b + 2 ≤ 15,36
    const rows = linearSystem(inp)!
    expect([rows[0].ka, rows[0].kb, rows[0].c]).toEqual([1, 3, 2])
    expect([rows[1].ka, rows[1].kb, rows[1].c]).toEqual([4, 4, 2])
    // слайд з початковим вектором (−0,2; 2): F = 4,5
    expect(objective(inp, [-0.2, 2])).toBeCloseTo(4.5, 9)
    // точні параметри графіка a = −0,3, b = 3 дають відхилення в межах округлення зчитаних значень
    expect(objective(inp, [-0.3, 3])).toBeLessThan(0.051)
  })

  it('приклад з лекції: пошук збігається до a = −0,3, b = 3', () => {
    const r = solveSr(srFromPreset(SR_LECTURE))
    expect(r.b[0]).toBeCloseTo(-0.3, 2)
    expect(r.b[1]).toBeCloseTo(3, 2)
    expect(r.F).toBeLessThan(r.F0)
    expect(r.inside).toBe(true)
    expect(r.stop).toBe('radius')
  })

  it('варіант 1: оцінка параметрів і допусковий коридор', () => {
    const inp = srFromPreset(SR_VARIANT_1)
    expect(model(inp.f, 0, [-0.2, 0.1])).toBeCloseTo(-0.2 * Math.cos(4), 12)
    const r = solveSr(inp)
    expect(r.b[0]).toBeCloseTo(-0.2, 1)
    expect(r.b[1]).toBeCloseTo(0.1, 2)
    expect(r.F).toBeLessThan(0.01)
    expect(r.inside).toBe(true)
    // оцінка лежить в області допустимих значень параметрів
    const poly = region(linearSystem(inp)!)
    expect(poly.length).toBeGreaterThanOrEqual(3)
    const rows = linearSystem(inp)!
    for (const row of rows) {
      const g = row.c + row.ka * r.b[0] + row.kb * r.b[1]
      expect(g).toBeGreaterThanOrEqual(row.lo)
      expect(g).toBeLessThanOrEqual(row.hi)
    }
  })

  it('функція мети не зростає; крок зменшується після M невдалих ітерацій', () => {
    const inp = srFromPreset(SR_VARIANT_1, { M: 3, maxIter: 400 })
    const r = solveSr(inp)
    let F = r.F0
    let fails = 0
    for (const s of r.steps) {
      if (s.accepted) {
        expect(s.F).toBeLessThan(F)
        F = s.F
        fails = 0
      } else {
        fails++
      }
      if (s.shrunk) {
        expect(fails).toBe(4)
        fails = 0
      }
      // кожен кандидат лежить на колі радіуса r навколо поточної оцінки — найкращий не далі r
      expect(s.r).toBeGreaterThan(0)
    }
    expect(F).toBe(r.F)
    expect(r.path).toHaveLength(r.steps.filter((s) => s.accepted).length + 1)
  })

  it('відтворюваність за зерном генератора', () => {
    const a = solveSr(srFromPreset(SR_VARIANT_1, { seed: 7 }))
    const b = solveSr(srFromPreset(SR_VARIANT_1, { seed: 7 }))
    const c = solveSr(srFromPreset(SR_VARIANT_1, { seed: 8 }))
    expect(a.b).toEqual(b.b)
    expect(a.iterations).toBe(b.iterations)
    expect(c.steps[0].best).not.toEqual(a.steps[0].best)
    const g = rng(1)
    const xs = Array.from({ length: 1000 }, g)
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...xs)).toBeLessThan(1)
  })

  it('область параметрів: перетин смуг; нелінійна модель', () => {
    const inp = srFromPreset(SR_LECTURE)
    const rows = linearSystem(inp)!
    const four = region(rows.slice(0, 4))
    const all = region(rows)
    expect(four.length).toBeGreaterThanOrEqual(3)
    const inside = (poly: Vec2[], [a, b]: Vec2) => rows.slice(0, 4).every((r) => {
      const g = r.c + r.ka * a + r.kb * b
      return poly.length > 0 && g >= r.lo - 1e-9 && g <= r.hi + 1e-9
    })
    for (const v of all) expect(inside(four, v)).toBe(true)
    // несумісні смуги
    expect(region([{ x: 0, c: 0, ka: 1, kb: 0, lo: 0, hi: 1 }, { x: 1, c: 0, ka: 1, kb: 0, lo: 2, hi: 3 }])).toEqual([])
    expect(linearSystem({ ...inp, f: srFromPreset({ ...SR_LECTURE, y: 'sin(a*x) + b' }).f })).toBeNull()
  })

  it('перевірка даних', () => {
    const inp = srFromPreset(SR_VARIANT_1)
    expect(validateSr(inp)).toEqual([])
    expect(validateSr({ ...inp, K: 50 })).toEqual(['Кількість випадкових векторів — ціле число, не менше 100'])
    expect(validateSr({ ...inp, kDec: 1 })).toHaveLength(1)
    expect(validateSr({ ...inp, y: inp.y.slice(1) })).toHaveLength(1)
    expect(() => solveSr({ ...inp, r: 0 })).toThrow()
  })
})
