import { type CSSProperties, useId } from 'react'

import { useI18n } from '@/lib/i18n'
import type { LightingConfig, LightingEffect } from '../../../shared/types'

export interface HeadsetFigureProps {
  lighting: LightingConfig
}

export function HeadsetFigure({ lighting }: HeadsetFigureProps) {
  const { t } = useI18n()
  const rawId = useId()
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '')
  const colours = lighting.colours.length > 0 ? lighting.colours : ['#a46bff']
  const colourA = colours[0]
  const colourB = colours[1] ?? colours[0]
  const style = {
    '--glow-duration': `${glowDuration(lighting.effect, lighting.speed)}s`,
  } as CSSProperties

  return (
    <div className="flex justify-center py-1">
      <svg
        role="img"
        aria-label={t('lights.figure.label')}
        data-effect={lighting.effect}
        style={style}
        viewBox="0 0 360 300"
        className="lighting-preview w-full max-w-[340px]">
        <defs>
          <radialGradient id={`glow-a-${id}`}>
            <stop offset="0%" stopColor={colourA} stopOpacity="0.95" />
            <stop offset="60%" stopColor={colourA} stopOpacity="0.45" />
            <stop offset="100%" stopColor={colourA} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`glow-b-${id}`}>
            <stop offset="0%" stopColor={colourB} stopOpacity="0.95" />
            <stop offset="60%" stopColor={colourB} stopOpacity="0.45" />
            <stop offset="100%" stopColor={colourB} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`body-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1b1e23" />
            <stop offset="100%" stopColor="#15171b" />
          </linearGradient>
          <filter
            id={`blur-${id}`}
            x="-60%"
            y="-60%"
            width="220%"
            height="220%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
        </defs>

        <ellipse
          cx="180"
          cy="285"
          rx="108"
          ry="7"
          fill="#000000"
          opacity="0.35"
        />

        <path
          d="M84 190 V150 C84 88 126 56 180 56 C234 56 276 88 276 150 V190"
          fill="none"
          stroke="#2a2e35"
          strokeWidth="24"
          strokeLinecap="round"
        />
        <path
          d="M84 190 V150 C84 88 126 56 180 56 C234 56 276 88 276 150 V190"
          fill="none"
          stroke="#3d424b"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.8"
        />
        <path
          d="M128 72 C144 62 162 58 180 58 C198 58 216 62 232 72"
          fill="none"
          stroke="#ece8e1"
          strokeOpacity="0.16"
          strokeWidth="2"
          strokeLinecap="round"
        />

        <rect
          x="48"
          y="148"
          width="72"
          height="122"
          rx="30"
          fill={`url(#body-${id})`}
          stroke="#2a2e35"
          strokeWidth="2"
        />
        <rect
          x="240"
          y="148"
          width="72"
          height="122"
          rx="30"
          fill={`url(#body-${id})`}
          stroke="#2a2e35"
          strokeWidth="2"
        />
        <rect
          x="58"
          y="160"
          width="52"
          height="98"
          rx="22"
          fill="#0e0f12"
          stroke="#2a2e35"
          strokeWidth="1.5"
        />
        <rect
          x="250"
          y="160"
          width="52"
          height="98"
          rx="22"
          fill="#0e0f12"
          stroke="#2a2e35"
          strokeWidth="1.5"
        />

        <g filter={`url(#blur-${id})`}>
          <circle
            className="glow-layer glow-layer-a"
            cx="84"
            cy="209"
            r="30"
            fill={`url(#glow-a-${id})`}
          />
          <circle
            className="glow-layer glow-layer-b"
            cx="84"
            cy="209"
            r="25"
            fill={`url(#glow-b-${id})`}
          />
          <circle
            className="glow-layer glow-layer-b"
            cx="276"
            cy="209"
            r="30"
            fill={`url(#glow-a-${id})`}
          />
          <circle
            className="glow-layer glow-layer-a"
            cx="276"
            cy="209"
            r="25"
            fill={`url(#glow-b-${id})`}
          />
        </g>

        <g fill="none" stroke="#ece8e1" strokeOpacity="0.45" strokeWidth="2.5">
          <circle cx="84" cy="209" r="14" />
          <circle cx="276" cy="209" r="14" />
        </g>
        <g fill="#ece8e1" fillOpacity="0.85">
          <circle cx="84" cy="209" r="3.5" />
          <circle cx="276" cy="209" r="3.5" />
        </g>

        <path
          d="M72 260 C74 280 108 289 142 284"
          fill="none"
          stroke="#3d424b"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <rect
          x="136"
          y="278"
          width="22"
          height="11"
          rx="5.5"
          fill="#2a2e35"
          stroke="#3d424b"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  )
}

function glowDuration(effect: LightingEffect, speed: number): number {
  const clamped = Math.min(100, Math.max(25, speed))
  if (effect === 'glitch') return 0.7 + (100 - clamped) * 0.012
  return 1.4 + (100 - clamped) * 0.028
}
