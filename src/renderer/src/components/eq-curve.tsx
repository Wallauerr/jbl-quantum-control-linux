import { useId, useMemo } from 'react'

import { useI18n } from '@/lib/i18n'
import { type EqConfig, eqResponseDb } from '../../../shared/eq.ts'

export interface EqCurveProps {
  config: EqConfig
}

const WIDTH = 360
const HEIGHT = 132
const PAD_X = 6
const PAD_Y = 8
const MIN_FREQ = 20
const MAX_FREQ = 20_000
const DB_RANGE = 15
const SAMPLE_COUNT = 160
const GRID_LINES = [-12, -6, 0, 6, 12]
const FREQ_TICKS = [31, 125, 500, 2000, 8000, 16000]

export function EqCurve({ config }: EqCurveProps) {
  const { t } = useI18n()
  const rawId = useId()
  const gradientId = `eq-curve-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const geometry = useMemo(() => buildGeometry(config), [config])

  return (
    <svg
      role="img"
      aria-label={t('eq.curve.label')}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto w-full">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--violet)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--violet)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {GRID_LINES.map(db => {
        const y = yForDb(db)
        return (
          <g key={db}>
            <line
              x1={PAD_X}
              x2={WIDTH - PAD_X}
              y1={y}
              y2={y}
              stroke={db === 0 ? 'var(--line-strong)' : 'var(--border)'}
              strokeWidth={db === 0 ? 1 : 0.75}
              strokeDasharray={db === 0 ? undefined : '2 3'}
            />
            <text
              x={WIDTH - PAD_X - 2}
              y={y - 3}
              textAnchor="end"
              fontSize="8"
              fill="var(--muted-foreground)">
              {db > 0 ? `+${db}` : db}
            </text>
          </g>
        )
      })}

      {FREQ_TICKS.map(freq => {
        const x = xForFreq(freq)
        return (
          <g key={freq}>
            <line
              x1={x}
              x2={x}
              y1={PAD_Y}
              y2={HEIGHT - PAD_Y}
              stroke="var(--border)"
              strokeWidth="0.75"
              strokeDasharray="2 3"
            />
            <text
              x={x}
              y={HEIGHT - 1}
              textAnchor="middle"
              fontSize="8"
              fill="var(--muted-foreground)">
              {formatFrequency(freq)}
            </text>
          </g>
        )
      })}

      <path d={geometry.area} fill={`url(#${gradientId})`} stroke="none" />
      <path
        d={geometry.line}
        fill="none"
        stroke="var(--violet)"
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}

function buildGeometry(config: EqConfig): { line: string; area: string } {
  const freqs = Array.from({ length: SAMPLE_COUNT }, (_, index) =>
    Math.exp(
      Math.log(MIN_FREQ) +
        ((Math.log(MAX_FREQ) - Math.log(MIN_FREQ)) * index) /
          (SAMPLE_COUNT - 1),
    ),
  )
  const gains = eqResponseDb(config, freqs)
  const points = freqs.map((freq, index) => ({
    x: xForFreq(freq),
    y: yForDb(clampDb(gains[index] ?? 0)),
  }))
  const line = points
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)} ${point.y.toFixed(2)}`,
    )
    .join(' ')
  const zero = yForDb(0)
  const first = points[0]
  const last = points[points.length - 1]
  const area =
    first && last
      ? `${line} L${last.x.toFixed(2)} ${zero.toFixed(2)} L${first.x.toFixed(2)} ${zero.toFixed(2)} Z`
      : line
  return { line, area }
}

function xForFreq(freq: number): number {
  const ratio =
    (Math.log(freq) - Math.log(MIN_FREQ)) /
    (Math.log(MAX_FREQ) - Math.log(MIN_FREQ))
  return PAD_X + ratio * (WIDTH - PAD_X * 2)
}

function yForDb(db: number): number {
  const ratio = (db + DB_RANGE) / (DB_RANGE * 2)
  return PAD_Y + (1 - ratio) * (HEIGHT - PAD_Y * 2 - 4)
}

function clampDb(db: number): number {
  return Math.max(-DB_RANGE, Math.min(DB_RANGE, db))
}

function formatFrequency(freq: number): string {
  return freq >= 1000 ? `${freq / 1000}k` : String(freq)
}
