import { useId } from 'react'

/* ---------- helpers ---------- */
// Catmull-Rom -> cubic bezier smoothing for a set of [x,y] points
function smoothPath(points) {
  if (points.length < 2) return ''
  let d = `M ${points[0][0]},${points[0][1]}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] || p2
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2[0]},${p2[1]}`
  }
  return d
}

/* ---------- Donut chart ---------- */
export function DonutChart({ segments, size = 190, thickness = 22, centerLabel = 'Total' }) {
  const total = segments.reduce((s, x) => s + x.value, 0)
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  const cx = size / 2
  let offset = 0

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      style={{ width: '100%', maxWidth: size, height: 'auto' }}
      role="img"
      aria-label="Order status breakdown"
    >
      <circle cx={cx} cy={cx} r={r} fill="none" stroke="var(--cream-2)" strokeWidth={thickness} />
      {segments.map((seg, i) => {
        const frac = seg.value / total
        const len = frac * c
        const dash = `${len} ${c - len}`
        const el = (
          <circle
            key={i}
            className="donut-seg"
            cx={cx}
            cy={cx}
            r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth={thickness}
            strokeDasharray={dash}
            strokeDashoffset={-offset}
            strokeLinecap="round"
            transform={`rotate(-90 ${cx} ${cx})`}
            style={{ animation: `fadeIn 0.6s ease ${i * 0.1}s both` }}
          >
            <title>{`${seg.label}: ${seg.value}`}</title>
          </circle>
        )
        offset += len
        return el
      })}
      <g className="donut-center">
        <text x={cx} y={cx - 2} className="dc-value" fontSize="30">{total.toLocaleString()}</text>
        <text x={cx} y={cx + 18} className="dc-label">{centerLabel}</text>
      </g>
    </svg>
  )
}

/* ---------- Mini sparkline (KPI cards) ---------- */
export function MiniSpark({ data, color = '#9ed387' }) {
  const uid = useId().replace(/:/g, '')
  const W = 120
  const H = 40
  const max = Math.max(...data)
  const min = Math.min(...data)
  const pts = data.map((v, i) => [
    (W * i) / (data.length - 1),
    H - 4 - ((H - 8) * (v - min)) / (max - min || 1),
  ])
  const line = smoothPath(pts)
  const area = `${line} L ${W},${H} L 0,${H} Z`
  return (
    <svg className="kpi-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`sp-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sp-${uid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
