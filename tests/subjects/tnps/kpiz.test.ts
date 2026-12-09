import { describe, expect, it } from 'vitest'
import {
  KPIZ_PRESETS,
  add,
  chain,
  hasCycle,
  identity,
  inverse,
  moduleP,
  multiply,
  solveKpiz,
  tau0,
  validateKpiz,
  type KpizData,
} from '../../../src/subjects/tnps/core/kpiz'

const preset = (id: string): KpizData => structuredClone(KPIZ_PRESETS.find((p) => p.id === id)!.data)

describe('ТНПС КПІЗ: стохастичний метод', () => {
  it('приклад лекції без циклів (8 модулів)', () => {
    const d = preset('ex1')
    // τ₀ за формулою Муса — як у лекції
    const expected = [50, 42.857, 22.938, 56.9, 14.45, 38.167, 90, 122.86]
    d.modules.forEach((m, i) => expect(tau0(m, d.K)).toBeCloseTo(expected[i], 1))
    // Pi(t) з лекції (модулі 1, 2, 4, 7, 8)
    expect(moduleP(d.modules[0], d.K, d.C)).toBeCloseTo(0.972, 3)
    expect(moduleP(d.modules[1], d.K, d.C)).toBeCloseTo(0.958, 3)
    expect(moduleP(d.modules[3], d.K, d.C)).toBeCloseTo(0.966, 3)
    expect(moduleP(d.modules[6], d.K, d.C)).toBeCloseTo(0.965, 3)
    expect(moduleP(d.modules[7], d.K, d.C)).toBeCloseTo(0.994, 3)
    const r = solveKpiz(d)
    expect(r.cycleFound).toBe(false)
    expect(r.reliability).toBeCloseTo(0.91, 2)
    expect(r.T[0][9]).toBe(r.reliability)
  })

  it('приклад лекції з циклами (7 модулів)', () => {
    const d = preset('ex2')
    expect(tau0(d.modules[0], d.K)).toBeCloseTo(23.9, 1)
    expect(tau0(d.modules[5], d.K)).toBeCloseTo(100, 6)
    expect(moduleP(d.modules[0], d.K, d.C)).toBeCloseTo(0.972, 3)
    expect(moduleP(d.modules[5], d.K, d.C)).toBeCloseTo(0.982, 3)
    const r = solveKpiz(d)
    expect(r.cycleFound).toBe(true)
    expect(r.reliability).toBeCloseTo(0.71, 2)
    expect(r.T[1][1]).toBeCloseTo(1.03, 2)
  })

  it('без циклів сума степенів збігається з (I − G)⁻¹', () => {
    const d = preset('v1')
    const series = solveKpiz(d)
    const inv = solveKpiz({ ...d, cyclic: true })
    expect(series.powers.length).toBeGreaterThan(1)
    expect(series.reliability).toBeCloseTo(inv.reliability, 12)
    series.T.forEach((row, i) => row.forEach((x, j) => expect(x).toBeCloseTo(inv.T[i][j], 12)))
  })

  it('з циклами (I − G)⁻¹ збігається з частковою сумою ряду', () => {
    const r = solveKpiz(preset('v1c'))
    let sum = identity(r.size)
    let power = identity(r.size)
    for (let k = 0; k < 400; k++) {
      power = multiply(power, r.G)
      sum = add(sum, power)
    }
    expect(sum[0][r.size - 1]).toBeCloseTo(r.reliability, 10)
  })

  it('варіант 1: показники модулів і результат', () => {
    const d = preset('v1')
    expect(d.modules).toHaveLength(10)
    // модуль 1: τ₀ = 750 / (10⁷ · 10⁻⁷ · 3) = 250; τ = 250·e^(200/250)
    expect(tau0(d.modules[0], 1)).toBeCloseTo(250, 9)
    expect(moduleP(d.modules[0], 1, 1)).toBeCloseTo(Math.exp(-2 / (250 * Math.exp(0.8))), 12)
    const r = solveKpiz(d)
    expect(r.p[0]).toBe(1)
    expect(r.p[11]).toBe(1)
    for (const p of r.p) expect(p).toBeGreaterThan(0.8)
    expect(r.reliability).toBeGreaterThan(0.8)
    expect(r.reliability).toBeLessThan(1)
    // надійність системи не вища за надійність обов'язкового модуля 1
    expect(r.reliability).toBeLessThan(r.p[1])
  })

  it('лінійний граф: добуток імовірностей модулів', () => {
    const d = preset('v1')
    const r = solveKpiz({ ...d, P: chain(10) })
    expect(r.reliability).toBeCloseTo(r.p.reduce((a, b) => a * b, 1), 12)
  })

  it('обернена матриця і пошук циклів', () => {
    const m = [[2, 1], [5, 3]]
    const inv = inverse(m)!
    ;[[3, -1], [-5, 2]].forEach((row, i) => row.forEach((x, j) => expect(inv[i][j]).toBeCloseTo(x, 12)))
    expect(inverse([[1, 2], [2, 4]])).toBeNull()
    expect(hasCycle(chain(4))).toBe(false)
    expect(hasCycle(preset('ex2').P)).toBe(true)
  })

  it('перевірка даних', () => {
    for (const p of KPIZ_PRESETS) expect(validateKpiz(p.data)).toEqual([])
    const bad = preset('v1')
    bad.P[1][2] = 0.5
    expect(validateKpiz(bad)[0]).toContain('Вершина 1')
    const cyc = preset('v1c')
    cyc.cyclic = false
    expect(validateKpiz(cyc)).toEqual(['У графі є цикл — поставте позначку «Граф містить цикли»'])
    const neg = preset('v1')
    neg.modules[2].n = 0
    expect(validateKpiz(neg)[0]).toContain('Модуль 3')
    expect(() => solveKpiz(neg)).toThrow()
    const small = preset('v1')
    small.modules = small.modules.slice(0, 2)
    expect(validateKpiz(small)[0]).toContain('від 3 до 10')
  })
})
