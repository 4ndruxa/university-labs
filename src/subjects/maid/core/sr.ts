// Самостійна робота: оцінювання параметрів статичної системи методом випадкового пошуку (лекція 8)
//
//   [yᵢ] = [yᵢ − δ·|yᵢ|; yᵢ + δ·|yᵢ|]            — інтервали допустимих значень виходу
//   yᵢ⁻ ≤ g(xᵢ; a, b) ≤ yᵢ⁺, i = 1…N             — ІСЛАР відносно параметрів
//   F(b) = max |g(xᵢ; b) − mid[yᵢ]| → min         — функція мети
//   bₖ = b + r·ξₖ,  ξₖ = Δbₖ / |Δbₖ|, Δb ∈ [−1; 1] — K випадкових векторів навколо поточної оцінки
//   покращення → нова оцінка, m = 0; інакше m = m + 1; m > M → r = k_dec·r, m = 0
import { evalAt, parseFunction, type Node } from './func'

export const SR_PARAMS = ['a', 'b'] as const
export type Vec2 = [number, number]

export interface SrPreset {
  id: string
  title: string
  /** Вираз від x з параметрами a, b */
  y: string
  x: number[]
  /** Значення функції, зчитані з графіка в точках x */
  yRead: number[]
  /** Відносна ширина інтервалу, % */
  tol: number
  start: Vec2
}

/** Варіант 1: значення зчитано з графіка завдання в точках 1…10 з точністю до 0,01 */
export const SR_VARIANT_1: SrPreset = {
  id: 'v1',
  title: 'Варіант 1',
  y: 'sin(0.13x) + a*cos(x + 4) + b*x',
  x: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  yRead: [0.18, 0.27, 0.53, 0.93, 1.29, 1.47, 1.49, 1.5, 1.64, 1.93],
  tol: 20,
  start: [1, 1],
}

/** Приклад з лекції 8 */
export const SR_LECTURE: SrPreset = {
  id: 'lecture',
  title: 'Приклад з лекції',
  y: 'a*(x - 2)^2 + b*x + 2',
  x: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  yRead: [10.7, 12.8, 14.3, 15.2, 15.5, 15.2, 14.3, 12.8, 10.7, 8],
  tol: 20,
  start: [-0.2, 2],
}

export const SR_PRESETS: readonly SrPreset[] = [SR_VARIANT_1, SR_LECTURE]

export interface SrSettings {
  /** Початковий радіус пошуку */
  r: number
  /** Коефіцієнт зменшення кроку, 0 < k_dec < 1 */
  kDec: number
  /** Кількість невдалих ітерацій, після якої крок зменшується */
  M: number
  /** Кількість випадкових векторів на ітерації (не менше 100) */
  K: number
  /** Пошук зупиняється, коли r < rMin */
  rMin: number
  maxIter: number
  seed: number
}

export const SR_DEFAULTS: SrSettings = { r: 1, kDec: 0.8, M: 10, K: 100, rMin: 1e-4, maxIter: 5000, seed: 1 }

export interface SrInput extends SrSettings {
  f: Node
  x: number[]
  y: number[]
  tol: number
  start: Vec2
}

export const srFromPreset = (p: SrPreset, s: Partial<SrSettings> = {}): SrInput => ({
  ...SR_DEFAULTS,
  ...s,
  f: parseFunction(p.y, SR_PARAMS),
  x: p.x,
  y: p.yRead,
  tol: p.tol,
  start: p.start,
})

/** Генератор псевдовипадкових чисел mulberry32: результат відтворюється за тим самим seed */
export function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const model = (f: Node, x: number, [a, b]: Vec2): number => evalAt(f, x, { a, b })

/** Інтервали допустимих значень: yᵢ ∓ δ·|yᵢ| */
export const corridor = (y: number[], tol: number): { lo: number[]; hi: number[] } => ({
  lo: y.map((v) => v - (Math.abs(v) * tol) / 100),
  hi: y.map((v) => v + (Math.abs(v) * tol) / 100),
})

/** Функція мети: найбільше відхилення моделі від середин інтервалів */
export const objective = (inp: Pick<SrInput, 'f' | 'x' | 'y'>, b: Vec2): number =>
  inp.x.reduce((m, x, i) => Math.max(m, Math.abs(model(inp.f, x, b) - inp.y[i])), 0)

/** Рядок ІСЛАР: lo ≤ c + a·ka + b·kb ≤ hi */
export interface Row {
  x: number
  lo: number
  hi: number
  c: number
  ka: number
  kb: number
}

/** ІСЛАР відносно a, b; null — модель нелінійна за параметрами */
export function linearSystem(inp: Pick<SrInput, 'f' | 'x' | 'y' | 'tol'>): Row[] | null {
  const { lo, hi } = corridor(inp.y, inp.tol)
  const rows = inp.x.map((x, i) => {
    const c = model(inp.f, x, [0, 0])
    return { x, lo: lo[i], hi: hi[i], c, ka: model(inp.f, x, [1, 0]) - c, kb: model(inp.f, x, [0, 1]) - c }
  })
  const linear = rows.every((r) => Math.abs(model(inp.f, r.x, [2, -3]) - (r.c + 2 * r.ka - 3 * r.kb)) < 1e-9 * (1 + Math.abs(r.c)))
  return linear ? rows : null
}

/** Відсікання опуклого многокутника півплощиною ka·a + kb·b ≤ rhs (алгоритм Сазерленда — Годжмена) */
function clip(poly: Vec2[], ka: number, kb: number, rhs: number): Vec2[] {
  const out: Vec2[] = []
  const side = (p: Vec2) => ka * p[0] + kb * p[1] - rhs
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    const sp = side(p)
    const sq = side(q)
    if (sp <= 0) out.push(p)
    if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) {
      const t = sp / (sp - sq)
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])])
    }
  }
  return out
}

/** Область допустимих значень параметрів — перетин смуг вибраних рядків ІСЛАР; [] — порожня */
export function region(rows: Row[], bound = 1e3): Vec2[] {
  let poly: Vec2[] = [[-bound, -bound], [bound, -bound], [bound, bound], [-bound, bound]]
  for (const r of rows) {
    poly = clip(poly, r.ka, r.kb, r.hi - r.c)
    poly = clip(poly, -r.ka, -r.kb, r.c - r.lo)
    if (poly.length < 3) return []
  }
  return poly
}

export function validateSr(inp: SrInput): string[] {
  const errors: string[] = []
  const finite = (v: number) => Number.isFinite(v)
  if (inp.x.length < 2) errors.push('Потрібно щонайменше 2 точки вимірювання')
  if (inp.x.length !== inp.y.length) errors.push('Кількість значень y має збігатися з кількістю точок x')
  if (![...inp.x, ...inp.y].every(finite)) errors.push('x та y — числа')
  if (!(inp.tol > 0 && inp.tol < 100)) errors.push('Ширина інтервалу — від 0 до 100 %')
  if (!inp.start.every(finite)) errors.push('Початковий вектор — два числа')
  if (!(inp.r > 0)) errors.push('Початковий радіус r — додатне число')
  if (!(inp.kDec > 0 && inp.kDec < 1)) errors.push('Коефіцієнт k_dec — від 0 до 1')
  if (!Number.isInteger(inp.M) || inp.M < 1) errors.push('M — ціле число від 1')
  if (!Number.isInteger(inp.K) || inp.K < 100) errors.push('Кількість випадкових векторів — ціле число, не менше 100')
  if (!(inp.rMin > 0 && inp.rMin < inp.r)) errors.push('Мінімальний радіус має бути додатним і меншим за початковий')
  if (!Number.isInteger(inp.maxIter) || inp.maxIter < 1) errors.push('Максимальна кількість ітерацій — ціле число від 1')
  if (!Number.isInteger(inp.seed)) errors.push('Зерно генератора — ціле число')
  return errors
}

export interface SrStep {
  iter: number
  r: number
  /** Найкращий з K векторів */
  best: Vec2
  F: number
  /** Вектор дав покращення і став поточною оцінкою */
  accepted: boolean
  /** Лічильник невдалих ітерацій після цього кроку */
  m: number
  /** На цьому кроці радіус зменшено */
  shrunk: boolean
}

export interface SrResult {
  start: Vec2
  F0: number
  steps: SrStep[]
  /** Оцінки після кожного покращення (з початковою) */
  path: Vec2[]
  b: Vec2
  F: number
  iterations: number
  /** Причина зупинки */
  stop: 'radius' | 'limit'
  lo: number[]
  hi: number[]
  fitted: number[]
  /** Чи всі значення моделі лежать у своїх інтервалах */
  inside: boolean
}

export function solveSr(inp: SrInput): SrResult {
  const errors = validateSr(inp)
  if (errors.length) throw new Error(errors.join('\n'))
  const random = rng(inp.seed)
  let b: Vec2 = [...inp.start]
  let F = objective(inp, b)
  const F0 = F
  let r = inp.r
  let m = 0
  const steps: SrStep[] = []
  const path: Vec2[] = [b]
  let iter = 0
  while (r >= inp.rMin && iter < inp.maxIter) {
    iter++
    let best: Vec2 = b
    let bestF = Infinity
    for (let k = 0; k < inp.K; k++) {
      let da = 0
      let db = 0
      let R = 0
      do {
        da = 2 * random() - 1
        db = 2 * random() - 1
        R = Math.hypot(da, db)
      } while (R === 0)
      const cand: Vec2 = [b[0] + (r * da) / R, b[1] + (r * db) / R]
      const Fc = objective(inp, cand)
      if (Fc < bestF) {
        bestF = Fc
        best = cand
      }
    }
    const accepted = bestF < F
    const rUsed = r
    if (accepted) {
      b = best
      F = bestF
      m = 0
      path.push(b)
    } else {
      m++
    }
    let shrunk = false
    if (m > inp.M) {
      r *= inp.kDec
      m = 0
      shrunk = true
    }
    steps.push({ iter, r: rUsed, best, F: bestF, accepted, m, shrunk })
  }
  const { lo, hi } = corridor(inp.y, inp.tol)
  const fitted = inp.x.map((x) => model(inp.f, x, b))
  return {
    start: [...inp.start],
    F0,
    steps,
    path,
    b,
    F,
    iterations: iter,
    stop: r < inp.rMin ? 'radius' : 'limit',
    lo,
    hi,
    fitted,
    inside: fitted.every((v, i) => v >= lo[i] && v <= hi[i]),
  }
}
