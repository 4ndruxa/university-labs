import { useMemo, useState } from 'react'
import { Alert, Badge, Button, Col, Form, Row, Table } from 'react-bootstrap'
import { LineChart } from '../../../shared/components/LineChart'
import { fmtTick, niceTicks, padded, scale } from '../../../shared/components/plot'
import { Window } from '../../../shared/components/Window'
import {
  FuncError,
  SR_DEFAULTS,
  SR_PARAMS,
  SR_PRESETS,
  fmtNum,
  formatFunction,
  linearSystem,
  parseFunction,
  region,
  solveSr,
  validateSr,
  type SrInput,
  type SrPreset,
  type SrResult,
  type Vec2,
} from '../core'

interface Draft {
  preset: string
  y: string
  x: string
  yRead: string
  tol: string
  a0: string
  b0: string
  r: string
  kDec: string
  M: string
  K: string
  rMin: string
  seed: string
}

const toDraft = (p: SrPreset): Draft => ({
  preset: p.id,
  y: p.y,
  x: p.x.join('; '),
  yRead: p.yRead.join('; '),
  tol: String(p.tol),
  a0: String(p.start[0]),
  b0: String(p.start[1]),
  r: String(SR_DEFAULTS.r),
  kDec: String(SR_DEFAULTS.kDec),
  M: String(SR_DEFAULTS.M),
  K: String(SR_DEFAULTS.K),
  rMin: String(SR_DEFAULTS.rMin),
  seed: String(SR_DEFAULTS.seed),
})

const num = (s: string) => (/^\s*-?\d+([.,]\d+)?(e-?\d+)?\s*$/i.test(s) ? Number(s.replace(',', '.')) : Number.NaN)
const list = (s: string) => s.split(/[;\s]+/).filter(Boolean).map(num)
const f4 = (x: number) => fmtNum(x, 4)

function parse(d: Draft): { input: SrInput | null; errors: string[] } {
  try {
    const input: SrInput = {
      f: parseFunction(d.y, SR_PARAMS),
      x: list(d.x),
      y: list(d.yRead),
      tol: num(d.tol),
      start: [num(d.a0), num(d.b0)],
      r: num(d.r),
      kDec: num(d.kDec),
      M: num(d.M),
      K: num(d.K),
      rMin: num(d.rMin),
      maxIter: SR_DEFAULTS.maxIter,
      seed: num(d.seed),
    }
    const errors = validateSr(input)
    return { input: errors.length ? null : input, errors }
  } catch (e) {
    if (e instanceof FuncError) return { input: null, errors: [`Функція: ${e.message}`] }
    throw e
  }
}

const PW = 600
const PH = 340
const PM = { l: 56, r: 16, t: 16, b: 40 }

/** Площина параметрів: область допустимих значень і траєкторія пошуку */
function ParamPlane({ four, all, result }: { four: Vec2[]; all: Vec2[]; result: SrResult }) {
  // масштаб — за областю з чотирьох смуг і кінцем траєкторії; початок пошуку може бути поза рамкою
  const focus = [...(four.length ? four : all), result.b]
  const [a0, a1] = padded(Math.min(...focus.map((p) => p[0])), Math.max(...focus.map((p) => p[0])), 0.25)
  const [b0, b1] = padded(Math.min(...focus.map((p) => p[1])), Math.max(...focus.map((p) => p[1])), 0.25)
  const sx = scale(a0, a1, PM.l, PW - PM.r)
  const sy = scale(b0, b1, PH - PM.b, PM.t)
  const pts = (poly: Vec2[]) => poly.map(([a, b]) => `${sx(a)},${sy(b)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${PW} ${PH}`} className="chart" role="img" aria-label="Область допустимих значень параметрів і траєкторія пошуку">
      <defs>
        <clipPath id="sr-plane"><rect x={PM.l} y={PM.t} width={PW - PM.l - PM.r} height={PH - PM.t - PM.b} /></clipPath>
      </defs>
      {niceTicks(b0, b1, 5).map((t) => (
        <g key={`b${t}`}>
          <line className="chart-grid" x1={PM.l} x2={PW - PM.r} y1={sy(t)} y2={sy(t)} />
          <text className="chart-tick" x={PM.l - 6} y={sy(t) + 4} textAnchor="end">{fmtTick(t)}</text>
        </g>
      ))}
      {niceTicks(a0, a1, 6).map((t) => (
        <g key={`a${t}`}>
          <line className="chart-grid" x1={sx(t)} x2={sx(t)} y1={PM.t} y2={PH - PM.b} />
          <text className="chart-tick" x={sx(t)} y={PH - PM.b + 16} textAnchor="middle">{fmtTick(t)}</text>
        </g>
      ))}
      <g clipPath="url(#sr-plane)">
        {four.length > 0 && <polygon points={pts(four)} fill="#2563eb" fillOpacity={0.1} stroke="#2563eb" strokeDasharray="6 4" strokeWidth={1.2} />}
        {all.length > 0 && <polygon points={pts(all)} fill="#059669" fillOpacity={0.25} stroke="#059669" strokeWidth={1.4} />}
        <polyline points={pts(result.path)} fill="none" stroke="#dc2626" strokeWidth={1.3} />
        {result.path.map(([a, b], i) => <circle key={i} cx={sx(a)} cy={sy(b)} r={2.2} fill="#dc2626" />)}
        <circle cx={sx(result.b[0])} cy={sy(result.b[1])} r={5} fill="#fff" stroke="#dc2626" strokeWidth={2} />
      </g>
      <line className="chart-axis" x1={PM.l} x2={PW - PM.r} y1={PH - PM.b} y2={PH - PM.b} />
      <line className="chart-axis" x1={PM.l} x2={PM.l} y1={PM.t} y2={PH - PM.b} />
      <text className="chart-title" x={PW - PM.r} y={PH - 6} textAnchor="end">a</text>
      <text className="chart-title" x={8} y={PM.t + 4}>b</text>
    </svg>
  )
}

export default function Sr() {
  const [draft, setDraft] = useState<Draft>(() => toDraft(SR_PRESETS[0]))
  const { input, errors } = useMemo(() => parse(draft), [draft])
  const result = useMemo(() => (input ? solveSr(input) : null), [input])
  const rows = useMemo(() => (input ? linearSystem(input) : null), [input])
  const four = useMemo(() => (rows ? region(rows.slice(0, 4)) : []), [rows])
  const all = useMemo(() => (rows ? region(rows) : []), [rows])
  const set = (key: keyof Draft, value: string) => setDraft({ ...draft, preset: key === 'preset' ? value : draft.preset, [key]: value })
  const field = (key: keyof Draft, label: string, cols = 2) => (
    <Col xs={6} md={cols}>
      <Form.Group controlId={`sr-${key}`}>
        <Form.Label className="fw-medium small">{label}</Form.Label>
        <Form.Control size="sm" className="mono" value={draft[key]} onChange={(e) => set(key, e.target.value)} />
      </Form.Group>
    </Col>
  )
  // у таблиці ходу пошуку — перша ітерація, усі покращення та зменшення кроку
  const shown = result ? result.steps.filter((s) => s.iter === 1 || s.accepted || s.shrunk) : []
  const yAll = result && input ? [...result.lo, ...result.hi, ...result.fitted] : [0, 1]
  const [yMin, yMax] = padded(Math.min(...yAll), Math.max(...yAll))

  return (
    <>
      <Window
        title="Вікно 1. Вхідні дані"
        icon="bi-input-cursor-text"
        actions={
          <span className="d-inline-flex align-items-center gap-2">
            <Form.Select size="sm" aria-label="Набір даних" value={draft.preset} onChange={(e) => setDraft(toDraft(SR_PRESETS.find((p) => p.id === e.target.value)!))}>
              {SR_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Form.Select>
            <Button size="sm" variant="outline-secondary" className="no-print text-nowrap" onClick={() => setDraft(toDraft(SR_PRESETS.find((p) => p.id === draft.preset)!))}>
              <i className="bi bi-arrow-counterclockwise me-1" />Скинути
            </Button>
          </span>
        }
      >
        <Row className="g-3">
          <Col md={8}>
            <Form.Group controlId="sr-y">
              <Form.Label className="fw-medium small">Вихідна характеристика f(x) з параметрами a, b</Form.Label>
              <Form.Control size="sm" className="mono" value={draft.y} onChange={(e) => set('y', e.target.value)} />
            </Form.Group>
          </Col>
          {field('tol', 'Інтервал, ± %')}
          {field('seed', 'Зерно генератора')}
          <Col md={6}>
            <Form.Group controlId="sr-x">
              <Form.Label className="fw-medium small">Точки вимірювання x</Form.Label>
              <Form.Control size="sm" className="mono" value={draft.x} onChange={(e) => set('x', e.target.value)} />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group controlId="sr-yRead">
              <Form.Label className="fw-medium small">Значення y, зчитані з графіка</Form.Label>
              <Form.Control size="sm" className="mono" value={draft.yRead} onChange={(e) => set('yRead', e.target.value)} />
            </Form.Group>
          </Col>
          {field('a0', 'Початкове a₀')}
          {field('b0', 'Початкове b₀')}
          {field('r', 'Радіус r')}
          {field('kDec', 'k_dec')}
          {field('M', 'M')}
          {field('K', 'Векторів K')}
        </Row>
        <p className="small text-body-secondary mt-3 mb-0">
          r — початковий радіус пошуку, k_dec — коефіцієнт зменшення радіуса, M — кількість ітерацій без покращення,
          після якої радіус зменшується, K — кількість випадкових векторів на ітерації (не менше 100). Пошук
          зупиняється, коли r стає меншим за {draft.rMin}.
        </p>
        {errors.length > 0 && (
          <Alert variant="danger" className="mt-3 mb-0 small">
            {errors.map((e) => <div key={e}>{e}</div>)}
          </Alert>
        )}
      </Window>

      {input && result && (
        <Window title="Вікно 2. Інтервальні дані та ІСЛАР" icon="bi-distribute-vertical">
          <div className="mono small mb-2">f(x) = {formatFunction(input.f)}</div>
          <Table responsive size="sm" className="mono text-center small mb-0">
            <thead>
              <tr>
                <th>i</th><th>xᵢ</th><th>yᵢ</th><th>yᵢ⁻</th><th>yᵢ⁺</th>
                {rows && <th className="text-start">Рядок ІСЛАР</th>}
              </tr>
            </thead>
            <tbody>
              {input.x.map((x, i) => (
                <tr key={i}>
                  <td>{i + 1}</td><td>{x}</td><td>{f4(input.y[i])}</td><td>{f4(result.lo[i])}</td><td>{f4(result.hi[i])}</td>
                  {rows && (
                    <td className="text-start text-nowrap">
                      {f4(result.lo[i])} ≤ {f4(rows[i].c)} {rows[i].ka < 0 ? '−' : '+'} {f4(Math.abs(rows[i].ka))}·a {rows[i].kb < 0 ? '−' : '+'} {f4(Math.abs(rows[i].kb))}·b ≤ {f4(result.hi[i])}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
          {!rows && <Alert variant="warning" className="mt-3 mb-0 small">Модель нелінійна за параметрами — ІСЛАР та область параметрів не будуються, пошук виконується.</Alert>}
        </Window>
      )}

      {input && result && (
        <Window title="Вікно 3. Хід випадкового пошуку" icon="bi-shuffle">
          <div className="mono small mb-3">
            F(a₀, b₀) = {f4(result.F0)};  ітерацій: {result.iterations};  покращень: {result.path.length - 1};  зупинка:{' '}
            {result.stop === 'radius' ? `r < ${draft.rMin}` : 'досягнуто межі ітерацій'}
          </div>
          <div className="sr-trace">
            <Table size="sm" className="mono text-center small mb-0">
              <thead>
                <tr><th>Ітерація</th><th>r</th><th>a</th><th>b</th><th>F(a, b)</th><th>m</th><th className="text-start">Подія</th></tr>
              </thead>
              <tbody>
                {shown.map((s) => (
                  <tr key={s.iter}>
                    <td>{s.iter}</td><td>{fmtNum(s.r, 5)}</td><td>{f4(s.best[0])}</td><td>{f4(s.best[1])}</td><td>{fmtNum(s.F, 5)}</td><td>{s.m}</td>
                    <td className="text-start">{s.accepted ? 'покращення' : s.shrunk ? `r зменшено до ${fmtNum(s.r * input.kDec, 5)}` : 'без покращення'}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
          <p className="small text-body-secondary mt-2 mb-0">Показано першу ітерацію, усі покращення та зменшення радіуса; (a, b) — найкращий з K векторів ітерації.</p>
        </Window>
      )}

      {input && result && (
        <Window title="Вікно 4. Результат" icon="bi-bullseye">
          <Alert variant={result.inside ? 'primary' : 'warning'} className="mb-3">
            Оцінка вектора параметрів:{' '}
            <span className="mono fw-bold">a = {f4(result.b[0])};  b = {f4(result.b[1])};  F = {fmtNum(result.F, 5)}</span>{' '}
            <Badge bg={result.inside ? 'success' : 'warning'} text={result.inside ? undefined : 'dark'} className="fw-medium ms-1">
              {result.inside ? 'модель у межах усіх інтервалів' : 'модель виходить за межі інтервалів'}
            </Badge>
          </Alert>
          <div className="window-chart">
            <LineChart
              x={input.x}
              series={[
                { label: 'y⁺', values: result.hi, marker: 'none', dash: '5 4', color: '#94a3b8' },
                { label: 'y⁻', values: result.lo, marker: 'none', dash: '5 4', color: '#94a3b8' },
                { label: 'y з графіка', values: input.y, marker: 'circle', dash: '1 6', color: '#2563eb' },
                { label: 'модель f(x; a, b)', values: result.fitted, marker: 'diamond', color: '#dc2626' },
              ]}
              yMin={yMin}
              yMax={yMax}
              zeroLine
              xTitle="x"
              yTitle="y"
              ariaLabel="Інтервали вимірювань і знайдена модель"
            />
          </div>
          <Table responsive size="sm" className="mono text-center small mt-3 mb-0">
            <thead>
              <tr><th className="text-start">x</th>{input.x.map((x) => <th key={x}>{x}</th>)}</tr>
            </thead>
            <tbody>
              <tr><th className="text-start fw-medium">f(x; a, b)</th>{result.fitted.map((v, i) => <td key={i}>{f4(v)}</td>)}</tr>
              <tr><th className="text-start fw-medium">|f − y|</th>{result.fitted.map((v, i) => <td key={i}>{f4(Math.abs(v - input.y[i]))}</td>)}</tr>
            </tbody>
          </Table>
        </Window>
      )}

      {input && result && rows && (
        <Window title="Вікно 5. Область параметрів і траєкторія пошуку" icon="bi-bounding-box">
          <div className="window-chart">
            <div className="chart-legend-row">
              <span className="chart-legend-item"><span style={{ color: '#2563eb' }}>▱</span> перші чотири нерівності</span>
              <span className="chart-legend-item"><span style={{ color: '#059669' }}>■</span> уся ІСЛАР</span>
              <span className="chart-legend-item"><span style={{ color: '#dc2626' }}>●</span> траєкторія пошуку</span>
            </div>
            <ParamPlane four={four} all={all} result={result} />
          </div>
          <p className="small text-body-secondary mt-2 mb-0">
            {all.length ? 'Область допустимих значень параметрів — перетин допускових коридорів усіх нерівностей ІСЛАР.' : 'ІСЛАР несумісна: допускової області параметрів немає.'}{' '}
            Початкова точка ({f4(result.start[0])}; {f4(result.start[1])}) може лежати за межами рисунка.
          </p>
        </Window>
      )}
    </>
  )
}
