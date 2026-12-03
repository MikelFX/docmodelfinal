'use client'

import { useId } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

interface DTLogoProps {
  size?: number
  animated?: boolean
  variant?: 'full' | 'mark'
  className?: string
  /** Background colour behind the logo (used for the knock-out notch). Defaults to app dark. */
  bg?: string
}

// Exact paths from reference SVG (viewBox 0 0 280 220)
const D_PATH   = 'M 58 170 L 58 52 L 104 52 Q 150 52 150 111 Q 150 170 104 170 Z'
const KNOCK    = 'M 176 70 L 176 182'   // erases D where T stem crosses
const T_BAR    = 'M 138 62 L 234 62'
const T_STEM   = 'M 176 62 L 176 180'

const EASE: [number, number, number, number] = [0.65, 0, 0.35, 1]

export default function DTLogo({
  size = 48,
  animated = false,
  variant = 'mark',
  className,
  bg = 'var(--dt-bg)',
}: DTLogoProps) {
  const uid  = useId().replace(/:/g, '')
  const reduced = useReducedMotion()
  const go   = animated && !reduced

  // 280 × 220 viewBox → preserve aspect ratio
  const w = size
  const h = Math.round(size * (220 / 280))

  return (
    <motion.div
      className={className}
      style={{ width: w, height: h, display: 'inline-block', flexShrink: 0, position: 'relative', overflow: 'hidden' }}
      animate={go ? { y: [0, -6, 0] } : {}}
      transition={go ? { y: { duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 2.2 } } : {}}
    >
      <svg
        viewBox="0 0 280 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        width={w}
        height={h}
        style={{ overflow: 'visible' }}
      >
        <defs>
          <linearGradient id={`gp-${uid}`} x1="10%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%"   style={{ stopColor: 'var(--dt-acc-hi)' }} />
            <stop offset="55%"  style={{ stopColor: 'var(--dt-acc)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--dt-acc-text)' }} />
          </linearGradient>
          <filter id={`gl-${uid}`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="10" />
          </filter>
        </defs>

        {/* D path — purple gradient stroke */}
        <motion.path
          d={D_PATH}
          stroke={`url(#gp-${uid})`}
          strokeWidth="20"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={go ? { pathLength: 0 } : false}
          animate={{ pathLength: 1 }}
          transition={go ? { duration: 0.9, ease: EASE, delay: 0.25 } : { duration: 0 }}
        />

        {/* Knock-out: erases D where T stem crosses, same colour as background */}
        <motion.path
          d={KNOCK}
          style={{ stroke: bg }}
          strokeWidth="32"
          strokeLinecap="round"
          initial={go ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={go ? { duration: 0.4, ease: 'easeOut', delay: 1.0 } : { duration: 0 }}
        />

        {/* T stem */}
        <motion.path
          d={T_STEM}
          style={{ stroke: 'var(--dt-fg)' }}
          strokeWidth="20"
          strokeLinecap="round"
          initial={go ? { pathLength: 0 } : false}
          animate={{ pathLength: 1 }}
          transition={go ? { duration: 0.55, ease: EASE, delay: 1.0 } : { duration: 0 }}
        />

        {/* T crossbar */}
        <motion.path
          d={T_BAR}
          style={{ stroke: 'var(--dt-fg)' }}
          strokeWidth="20"
          strokeLinecap="round"
          initial={go ? { pathLength: 0 } : false}
          animate={{ pathLength: 1 }}
          transition={go ? { duration: 0.5, ease: EASE, delay: 1.4 } : { duration: 0 }}
        />
      </svg>

      {/* Sweep shine — fires once after draw completes */}
      {go && (
        <motion.div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(105deg, transparent 38%, rgb(var(--dt-ink-rgb) / 0.4) 50%, transparent 62%)',
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
          initial={{ x: '-160%' }}
          animate={{ x: '160%' }}
          transition={{ duration: 2.3, repeat: Infinity, repeatDelay: 1.9, ease: 'easeInOut', delay: 2.0 }}
        />
      )}

      {variant === 'full' && (
        <div style={{
          textAlign: 'center',
          marginTop: 6,
          fontSize: size * 0.38,
          fontWeight: 700,
          letterSpacing: '-0.5px',
        }}>
          <span style={{ color: 'var(--dt-acc-text)' }}>Doc</span>
          <span style={{ color: 'var(--dt-fg)' }}>Think</span>
        </div>
      )}
    </motion.div>
  )
}
