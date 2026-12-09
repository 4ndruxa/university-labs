import { useMemo, useState } from 'react'
import { Alert, Badge, Col, Form, Row, Table } from 'react-bootstrap'
import { Window } from '../../../shared/components/Window'
import {
  KPIZ_MAX_N,
  KPIZ_MIN_N,
  KPIZ_PRESETS,
  VARIANT_1_MODULES,
  chain,
  hasCycle,
  solveKpiz,
  validateKpiz,
  type KpizData,
  type KpizModule,
  type Matrix,
} from '../core/kpiz'

const dot = (x: number, digits = 4) => String(Number(x.toFixed(digits)))
const num = (s: string) => (/^\s*\d+([.,]\d+)?\s*$/.test(s) ? Number(s.replace(',', '.')) : Number.NaN)

/** Рядки таблиці показників модулів */
const FIELDS: { key: keyof KpizModule; title: string }[] = [
  { key: 'B', title: 'Кількість операторів B' },
  { key: 'A', title: 'Швидкість A, ×10⁷ опер/год' },
  { key: 'N', title: 'Початкова кількість помилок N' },
  { key: 't', title: 'Тривалість роботи t, с' },
  { key: 'n', title: 'Число відмов під час тестування n' },
  { key: 'T', title: 'Час тестування T, с' },
]

interface Draft {
  modules: Record<keyof KpizModule, string>[]
  K: string
  C: string
  P: string[][]
  cyclic: boolean
}

const moduleDraft = (m: KpizModule) => Object.fromEntries(FIELDS.map((f) => [f.key, String(m[f.key])])) as Draft['modules'][number]
const matrixDraft = (P: Matrix): string[][] => P.map((row) => row.map((p) => (p ? String(p) : '')))

const toDraft = (d: KpizData): Draft => ({
  modules: d.modules.map(moduleDraft),
  K: String(d.K),
  C: String(d.C),
  P: matrixDraft(d.P),
  cyclic: d.cyclic,
})

const toData = (d: Draft): KpizData => ({
  modules: d.modules.map((m) => Object.fromEntries(FIELDS.map((f) => [f.key, num(m[f.key])])) as unknown as KpizModule),
  K: num(d.K),
  C: num(d.C),
  P: d.P.map((row) => row.map((c) => (c.trim() === '' ? 0 : num(c)))),
  cyclic: d.cyclic,
})

function MatrixView({ m, digits = 4, highlight }: { m: Matrix; digits?: number; highlight?: [number, number] }) {
  return (
    <Table responsive size="sm" bordered className="mono text-center small mb-0 kpiz-matrix">
      <thead>
        <tr><th />{m.map((_, j) => <th key={j}>{j}</th>)}</tr>
      </thead>
      <tbody>
        {m.map((row, i) => (
          <tr key={i}>
            <th>{i}</th>
            {row.map((x, j) => {
              const hit = highlight?.[0] === i && highlight[1] === j
              return (
                <td key={j} className={hit ? 'table-primary fw-bold' : x === 0 ? 'text-body-tertiary' : ''}>
                  {dot(x, digits)}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </Table>
  )
}

export default function Kpiz() {
  const [presetId, setPresetId] = useState(KPIZ_PRESETS[0].id)
  const [draft, setDraft] = useState<Draft>(() => toDraft(KPIZ_PRESETS[0].data))
  const data = useMemo(() => toData(draft), [draft])
  const errors = useMemo(() => validateKpiz(data), [data])
  const result = useMemo(() => (errors.length ? null : solveKpiz(data)), [errors, data])
  const M = draft.modules.length
  const size = M + 2
  const matrixOk = data.P.flat().every((p) => Number.isFinite(p))
  const cycleFound = matrixOk && hasCycle(data.P)

  const pickPreset = (id: string) => {
    setPresetId(id)
    setDraft(toDraft(KPIZ_PRESETS.find((p) => p.id === id)!.data))
  }
  /** Зміна N: показники зайвих модулів відкидаються, нових — з таблиць варіанта; граф стає лінійним */
  const resize = (n: number) => {
    setPresetId('')
    const modules = Array.from({ length: n }, (_, i) => draft.modules[i] ?? moduleDraft(VARIANT_1_MODULES[i]))
    setDraft({ ...draft, modules, P: matrixDraft(chain(n)), cyclic: false })
  }
  const setModule = (i: number, key: keyof KpizModule, value: string) =>
    setDraft({ ...draft, modules: draft.modules.map((m, j) => (j === i ? { ...m, [key]: value } : m)) })
  const setP = (i: number, j: number, value: string) =>
    setDraft({ ...draft, P: draft.P.map((row, r) => (r === i ? row.map((c, k) => (k === j ? value : c)) : row)) })

  return (
    <>
      <Window title="Вікно 1. Показники модулів" icon="bi-input-cursor-text">
        <Row className="g-3 mb-3">
          <Col sm={6} lg={5}>
            <Form.Group controlId="kpiz-preset">
              <Form.Label className="fw-medium">Набір даних</Form.Label>
              <Form.Select value={presetId} onChange={(e) => pickPreset(e.target.value)}>
                {presetId === '' && <option value="">Власні дані</option>}
                {KPIZ_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </Form.Select>
            </Form.Group>
          </Col>
          <Col xs={6} sm={3} lg={2}>
            <Form.Group controlId="kpiz-n">
              <Form.Label className="fw-medium">Модулів N</Form.Label>
              <Form.Select className="mono" value={M} onChange={(e) => resize(Number(e.target.value))}>
                {Array.from({ length: KPIZ_MAX_N - KPIZ_MIN_N + 1 }, (_, i) => i + KPIZ_MIN_N).map((n) => <option key={n}>{n}</option>)}
              </Form.Select>
            </Form.Group>
          </Col>
          <Col xs={6} sm={3} lg={2}>
            <Form.Group controlId="kpiz-k">
              <Form.Label className="fw-medium">K, ×10⁻⁷</Form.Label>
              <Form.Control className="mono" inputMode="decimal" value={draft.K} isInvalid={!(num(draft.K) > 0)} onChange={(e) => setDraft({ ...draft, K: e.target.value })} />
            </Form.Group>
          </Col>
          <Col xs={6} sm={3} lg={2}>
            <Form.Group controlId="kpiz-c">
              <Form.Label className="fw-medium">C</Form.Label>
              <Form.Control className="mono" inputMode="decimal" value={draft.C} isInvalid={!(num(draft.C) > 0)} onChange={(e) => setDraft({ ...draft, C: e.target.value })} />
            </Form.Group>
          </Col>
        </Row>
        <p className="small text-body-secondary">
          K — коефіцієнт появи помилки (остання цифра номера в журналі ×10⁻⁷), C — коефіцієнт пропорційності.
        </p>
        <Table responsive size="sm" className="mono align-middle mb-0">
          <thead>
            <tr>
              <th>Модуль</th>
              {draft.modules.map((_, i) => <th key={i} className="text-center">{i + 1}</th>)}
            </tr>
          </thead>
          <tbody>
            {FIELDS.map((f) => (
              <tr key={f.key}>
                <th className="text-nowrap fw-medium small">{f.title}</th>
                {draft.modules.map((m, i) => (
                  <td key={i}>
                    <Form.Control
                      size="sm"
                      className="mono text-center px-1"
                      inputMode="decimal"
                      aria-label={`${f.title}, модуль ${i + 1}`}
                      value={m[f.key]}
                      isInvalid={!(num(m[f.key]) > 0)}
                      onChange={(e) => setModule(i, f.key, e.target.value)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      </Window>

      <Window title="Вікно 2. Зв'язки між модулями" icon="bi-diagram-3">
        <p className="small text-body-secondary">
          Рядок — звідки, стовпець — куди. Вершина 0 — початкова, {M + 1} — кінцева (обидві фіктивні). Порожня
          клітинка — переходу немає; сума імовірностей виходу з кожної вершини має дорівнювати 1.
        </p>
        <Table responsive size="sm" bordered className="mono text-center small align-middle kpiz-matrix">
          <thead>
            <tr><th />{draft.P.map((_, j) => <th key={j}>{j}</th>)}<th>Σ</th></tr>
          </thead>
          <tbody>
            {draft.P.slice(0, size - 1).map((row, i) => {
              const sum = data.P[i].reduce((s, p) => s + p, 0)
              const ok = Math.abs(sum - 1) < 1e-9
              return (
                <tr key={i}>
                  <th>{i}</th>
                  {row.map((c, j) => (
                    <td key={j} className="p-0">
                      {j === 0 ? null : (
                        <Form.Control
                          size="sm"
                          className="mono text-center border-0 rounded-0 px-0"
                          inputMode="decimal"
                          aria-label={`Перехід ${i} → ${j}`}
                          value={c}
                          isInvalid={c.trim() !== '' && !(num(c) >= 0 && num(c) <= 1)}
                          onChange={(e) => setP(i, j, e.target.value)}
                        />
                      )}
                    </td>
                  ))}
                  <td className={ok ? 'text-success fw-semibold' : 'text-danger fw-semibold'}>{Number.isFinite(sum) ? dot(sum, 3) : '?'}</td>
                </tr>
              )
            })}
          </tbody>
        </Table>
        <div className="d-flex flex-wrap align-items-center gap-3">
          <Form.Check
            type="switch"
            id="kpiz-cyclic"
            label="Граф містить цикли"
            checked={draft.cyclic}
            onChange={(e) => setDraft({ ...draft, cyclic: e.target.checked })}
          />
          <Badge bg={cycleFound ? 'warning' : 'secondary'} text={cycleFound ? 'dark' : undefined} className="fw-medium">
            {cycleFound ? 'У графі знайдено цикл' : 'Циклів у графі не знайдено'}
          </Badge>
          <span className="mono small text-body-secondary">
            {draft.cyclic ? 'T = (I − G)⁻¹' : 'T = I + G + G² + … + Gⁿ'}
          </span>
        </div>
        {errors.length > 0 && (
          <Alert variant="danger" className="mt-3 mb-0 small">
            {errors.map((e) => <div key={e}>{e}</div>)}
          </Alert>
        )}
      </Window>

      {result && (
        <Window title="Вікно 3. Імовірності безвідмовної роботи модулів" icon="bi-calculator">
          <div className="mono small mb-3">τ₀ = B / (A·K·N);  τ = τ₀·exp(C·T / (n·τ₀));  Pᵢ(tᵢ) = exp(−tᵢ / τ)</div>
          <Table responsive size="sm" className="mono text-center mb-0">
            <thead>
              <tr><th className="text-start">Модуль</th>{result.tau0.map((_, i) => <th key={i}>{i + 1}</th>)}</tr>
            </thead>
            <tbody>
              <tr><th className="text-start fw-medium">τ₀, с</th>{result.tau0.map((x, i) => <td key={i}>{dot(x, 2)}</td>)}</tr>
              <tr><th className="text-start fw-medium">τ, с</th>{result.tau.map((x, i) => <td key={i}>{dot(x, 2)}</td>)}</tr>
              <tr><th className="text-start fw-medium">Pᵢ(tᵢ)</th>{result.p.slice(1, -1).map((x, i) => <td key={i} className="fw-semibold">{dot(x)}</td>)}</tr>
            </tbody>
          </Table>
        </Window>
      )}

      {result && (
        <Window title="Вікно 4. Матриця G" icon="bi-grid-3x3">
          <p className="small text-body-secondary">Елементи G — добутки Pᵢⱼ·Pᵢ(tᵢ); для фіктивних вершин P₀ = P₍M₊₁₎ = 1.</p>
          <MatrixView m={result.G} />
        </Window>
      )}

      {result && (
        <Window title="Вікно 5. Матриця T і надійність системи" icon="bi-shield-check">
          <p className="small text-body-secondary">
            {result.cyclic
              ? 'Граф містить цикли, тому T = I + G + G² + … = (I − G)⁻¹.'
              : `Граф без циклів: T = I + G + G² + … + G${result.powers.length > 1 ? `^${result.powers.length}` : ''} (вищі степені G нульові).`}
          </p>
          <MatrixView m={result.T} highlight={[0, size - 1]} />
          <Alert variant="primary" className="mt-3 mb-0">
            Імовірність безпомилкового функціонування системи:{' '}
            <span className="mono fw-bold">T(0, {size - 1}) = {dot(result.reliability, 6)}</span>
          </Alert>
        </Window>
      )}
    </>
  )
}
