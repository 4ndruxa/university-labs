// КПІЗ: стохастичний метод оцінки надійності програмного комплексу (лекція, тема 8)
// Граф з M модулів і двох фіктивних вершин: 0 — початкова, M+1 — кінцева

export const KPIZ_MIN_N = 3
export const KPIZ_MAX_N = 10

/** Показники одного модуля */
export interface KpizModule {
  B: number // кількість операторів
  A: number // швидкість виконання, у таблиці ×10⁷ опер/год
  N: number // початкова кількість помилок
  t: number // тривалість роботи модуля, с
  n: number // число відмов під час тестування
  T: number // час тестування, с
}

export interface KpizData {
  modules: KpizModule[]
  /** Коефіцієнт появи помилки, у таблиці ×10⁻⁷ */
  K: number
  /** Коефіцієнт пропорційності */
  C: number
  /** Імовірності переходів, (M+2)×(M+2); рядок M+1 нульовий */
  P: number[][]
  /** Позначка користувача: граф містить цикли */
  cyclic: boolean
}

export const A_SCALE = 1e7
export const K_SCALE = 1e-7

const mods = (B: number[], A: number[], N: number[], t: number[], n: number[], T: number[]): KpizModule[] =>
  B.map((_, i) => ({ B: B[i], A: A[i], N: N[i], t: t[i], n: n[i], T: T[i] }))

/** Порожня матриця переходів з дугами from → [to, p] */
export function transitions(size: number, arcs: Record<number, [number, number][]>): number[][] {
  const P = Array.from({ length: size }, () => Array<number>(size).fill(0))
  for (const [from, list] of Object.entries(arcs)) for (const [to, p] of list) P[Number(from)][to] = p
  return P
}

/** Лінійний граф 0 → 1 → … → M → M+1 */
export const chain = (m: number): number[][] =>
  transitions(m + 2, Object.fromEntries(Array.from({ length: m + 1 }, (_, i) => [i, [[i + 1, 1]] as [number, number][]])))

/** Варіант 1 (таблиці 1–3 завдання), A = 1 → коефіцієнт появи помилки 1·10⁻⁷ */
export const VARIANT_1_MODULES: readonly KpizModule[] = mods(
  [750, 1100, 1000, 800, 500, 470, 1250, 1000, 210, 300],
  [1, 0.5, 1, 0.3, 1, 0.9, 1, 1.2, 1, 0.1],
  [3, 5, 2, 8, 9, 3, 9, 2, 4, 7],
  [2, 5, 4, 1, 6, 8, 3, 10, 11, 3],
  [1, 1, 2, 5, 3, 6, 3, 5, 6, 8],
  [200, 250, 190, 220, 210, 180, 170, 240, 160, 180],
)

export interface KpizPreset {
  id: string
  title: string
  data: KpizData
}

export const KPIZ_PRESETS: readonly KpizPreset[] = [
  {
    id: 'v1',
    title: 'Варіант 1, без циклів',
    data: {
      modules: [...VARIANT_1_MODULES],
      K: 1,
      C: 1,
      cyclic: false,
      P: transitions(12, {
        0: [[1, 1]],
        1: [[2, 0.6], [3, 0.4]],
        2: [[4, 0.7], [5, 0.3]],
        3: [[5, 0.5], [6, 0.5]],
        4: [[7, 1]],
        5: [[7, 0.6], [8, 0.4]],
        6: [[8, 1]],
        7: [[9, 0.8], [11, 0.2]],
        8: [[9, 0.5], [10, 0.5]],
        9: [[10, 0.7], [11, 0.3]],
        10: [[11, 1]],
      }),
    },
  },
  {
    id: 'v1c',
    title: 'Варіант 1, з циклами',
    data: {
      modules: [...VARIANT_1_MODULES],
      K: 1,
      C: 1,
      cyclic: true,
      P: transitions(12, {
        0: [[1, 1]],
        1: [[2, 0.6], [3, 0.4]],
        2: [[4, 0.7], [5, 0.3]],
        3: [[5, 0.5], [6, 0.5]],
        4: [[7, 1]],
        5: [[7, 0.6], [8, 0.4]],
        6: [[8, 1]],
        7: [[9, 0.8], [11, 0.2]],
        8: [[3, 0.2], [9, 0.4], [10, 0.4]],
        9: [[10, 0.7], [11, 0.3]],
        10: [[6, 0.1], [11, 0.9]],
      }),
    },
  },
  {
    id: 'ex1',
    title: 'Приклад лекції: 8 модулів, без циклів',
    data: {
      modules: mods(
        [1000, 750, 367, 569, 289, 458, 900, 860],
        [1, 0.5, 0.4, 1, 1, 0.8, 1, 0.7],
        [4, 7, 8, 2, 4, 3, 2, 2],
        [2, 4, 10, 3, 7, 9, 11, 4],
        [11, 6, 2, 7, 3, 3, 2, 1],
        [180, 200, 240, 165, 170, 210, 220, 200],
      ),
      K: 5,
      C: 1,
      cyclic: false,
      P: transitions(10, {
        0: [[1, 1]],
        1: [[2, 0.5], [4, 0.5]],
        2: [[3, 0.6], [4, 0.1], [5, 0.3]],
        3: [[8, 1]],
        4: [[5, 0.5], [6, 0.5]],
        5: [[8, 1]],
        6: [[7, 0.7], [8, 0.3]],
        7: [[9, 1]],
        8: [[9, 1]],
      }),
    },
  },
  {
    id: 'ex2',
    title: 'Приклад лекції: 7 модулів, з циклами',
    data: {
      modules: mods(
        [358, 542, 973, 1000, 376, 900, 734],
        [1, 0.2, 0.4, 0.5, 1, 0.9, 0.7],
        [3, 3, 5, 5, 6, 2, 4],
        [11, 21, 35, 22, 14, 15, 10],
        [3, 7, 4, 4, 2, 1, 9],
        [200, 145, 180, 210, 205, 210, 190],
      ),
      K: 5,
      C: 1,
      cyclic: true,
      P: transitions(9, {
        0: [[1, 1]],
        1: [[3, 0.9], [4, 0.1]],
        2: [[1, 1]],
        3: [[7, 0.7], [8, 0.3]],
        4: [[5, 1]],
        5: [[2, 0.4], [8, 0.6]],
        6: [[8, 1]],
        7: [[6, 0.2], [8, 0.8]],
      }),
    },
  },
]

export type Matrix = number[][]

export const identity = (n: number): Matrix => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)))

export const multiply = (a: Matrix, b: Matrix): Matrix =>
  a.map((row) => b[0].map((_, j) => row.reduce((s, x, k) => s + x * b[k][j], 0)))

export const add = (a: Matrix, b: Matrix): Matrix => a.map((row, i) => row.map((x, j) => x + b[i][j]))

/** Обернена матриця методом Гауса — Жордана з вибором головного елемента; null — матриця вироджена */
export function inverse(m: Matrix): Matrix | null {
  const n = m.length
  const a = m.map((row, i) => [...row, ...identity(n)[i]])
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r
    if (Math.abs(a[pivot][col]) < 1e-12) return null
    ;[a[col], a[pivot]] = [a[pivot], a[col]]
    const d = a[col][col]
    for (let j = 0; j < 2 * n; j++) a[col][j] /= d
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const f = a[r][col]
      if (f !== 0) for (let j = 0; j < 2 * n; j++) a[r][j] -= f * a[col][j]
    }
  }
  return a.map((row) => row.slice(n))
}

/** Чи є в графі переходів цикл (пошук у глибину) */
export function hasCycle(P: Matrix): boolean {
  const state = Array<number>(P.length).fill(0) // 0 — не відвідано, 1 — у стеку, 2 — завершено
  const visit = (v: number): boolean => {
    state[v] = 1
    for (let u = 0; u < P.length; u++) {
      if (!(P[v][u] > 0)) continue
      if (state[u] === 1) return true
      if (state[u] === 0 && visit(u)) return true
    }
    state[v] = 2
    return false
  }
  for (let v = 0; v < P.length; v++) if (state[v] === 0 && visit(v)) return true
  return false
}

/** Середнє напрацювання до початку тестування (формула Муса): τ₀ = B / (A·K·N) */
export const tau0 = (m: KpizModule, K: number): number => m.B / (m.A * A_SCALE * K * K_SCALE * m.N)

/** Напрацювання після тестування: τ = τ₀·exp(C·T / (n·τ₀)) */
export const tau = (m: KpizModule, K: number, C: number): number => {
  const t0 = tau0(m, K)
  return t0 * Math.exp((C * m.T) / (m.n * t0))
}

/** Імовірність безпомилкової роботи модуля: P(t) = exp(−t/τ) */
export const moduleP = (m: KpizModule, K: number, C: number): number => Math.exp(-m.t / tau(m, K, C))

export function validateKpiz(d: KpizData): string[] {
  const errors: string[] = []
  const M = d.modules.length
  if (M < KPIZ_MIN_N || M > KPIZ_MAX_N) errors.push(`Кількість модулів N — від ${KPIZ_MIN_N} до ${KPIZ_MAX_N}`)
  const positive = (x: number) => Number.isFinite(x) && x > 0
  d.modules.forEach((m, i) => {
    if (![m.B, m.A, m.N, m.t, m.n, m.T].every(positive)) errors.push(`Модуль ${i + 1}: усі показники мають бути додатними числами`)
  })
  if (!positive(d.K)) errors.push('Коефіцієнт появи помилки — додатне число')
  if (!positive(d.C)) errors.push('Коефіцієнт пропорційності — додатне число')
  if (d.P.length !== M + 2 || d.P.some((row) => row.length !== M + 2)) {
    errors.push('Матриця переходів має бути розміром (N+2)×(N+2)')
    return errors
  }
  if (d.P.flat().some((p) => !Number.isFinite(p) || p < 0 || p > 1)) errors.push('Імовірності переходів — числа від 0 до 1')
  for (let i = 0; i <= M; i++) {
    const sum = d.P[i].reduce((s, p) => s + p, 0)
    if (Math.abs(sum - 1) > 1e-9) errors.push(`Вершина ${i}: сума імовірностей виходу дорівнює ${Number(sum.toFixed(6))}, а має бути 1`)
  }
  if (d.P[M + 1].some((p) => p !== 0)) errors.push(`З кінцевої вершини ${M + 1} не може бути переходів`)
  if (d.P.some((row) => row[0] !== 0)) errors.push('У початкову вершину 0 не може бути переходів')
  if (errors.length) return errors
  if (!d.cyclic && hasCycle(d.P)) errors.push('У графі є цикл — поставте позначку «Граф містить цикли»')
  return errors
}

export interface KpizResult {
  size: number // M + 2
  tau0: number[] // по модулях
  tau: number[]
  p: number[] // по вершинах 0…M+1 (фіктивні — 1)
  G: Matrix
  T: Matrix
  /** Степені G, що увійшли до суми (лише для графа без циклів) */
  powers: Matrix[]
  cyclic: boolean
  /** Чи є цикл у графі насправді */
  cycleFound: boolean
  reliability: number // T[0][M+1]
}

export function solveKpiz(d: KpizData): KpizResult {
  const errors = validateKpiz(d)
  if (errors.length) throw new Error(errors.join('\n'))
  const M = d.modules.length
  const size = M + 2
  const t0 = d.modules.map((m) => tau0(m, d.K))
  const tt = d.modules.map((m) => tau(m, d.K, d.C))
  const p = [1, ...d.modules.map((m) => moduleP(m, d.K, d.C)), 1]
  const G = d.P.map((row, i) => row.map((pij) => pij * p[i]))
  const powers: Matrix[] = []
  let T: Matrix
  if (d.cyclic) {
    const inv = inverse(add(identity(size), G.map((row) => row.map((x) => -x))))
    if (!inv) throw new Error('Матриця I − G вироджена: з циклу немає виходу до кінцевої вершини')
    T = inv
  } else {
    // найдовший шлях без циклів має M+1 крок, далі степені нульові
    T = identity(size)
    let power = G
    for (let k = 1; k <= M + 1 && power.some((row) => row.some((x) => x !== 0)); k++) {
      powers.push(power)
      T = add(T, power)
      power = multiply(power, G)
    }
  }
  return { size, tau0: t0, tau: tt, p, G, T, powers, cyclic: d.cyclic, cycleFound: hasCycle(d.P), reliability: T[0][M + 1] }
}
