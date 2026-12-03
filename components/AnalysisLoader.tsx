'use client'

import { useState, useEffect, useId } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import DTLogo from './DTLogo'
import styles from './AnalysisLoader.module.css'

interface Props {
  currentStep: number
  steps?: string[]
  title?: string
  subtitle?: string
}

const DEFAULT_STEPS = [
  'Čtení a parsování dokumentu',
  'Identifikace rizikových klauzulí',
  'Generování doporučení',
]

// Checkmark matching reference: M5.5 10.5 L8.5 13.5 L14.5 6.5
function Check() {
  return (
    <svg viewBox="0 0 20 20" fill="none" width="100%" height="100%">
      <motion.path
        d="M5.5 10.5 L8.5 13.5 L14.5 6.5"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
      />
    </svg>
  )
}

const PARTICLES = [
  { w: 4, h: 4, left: '22%', top: '30%', dur: 11, delay: 0   },
  { w: 3, h: 3, left: '74%', top: '38%', dur: 14, delay: 2   },
  { w: 5, h: 5, left: '64%', top: '66%', dur: 9,  delay: 1   },
  { w: 3, h: 3, left: '34%', top: '70%', dur: 13, delay: 3   },
  { w: 2, h: 2, left: '48%', top: '22%', dur: 10, delay: 1.5 },
]

export default function AnalysisLoader({
  currentStep,
  steps = DEFAULT_STEPS,
  title = 'Analyzuji dokument',
  subtitle = 'Claude AI kontroluje každou klauzuli',
}: Props) {
  const reduced = useReducedMotion()

  // Animated "..." — sequential blink matching reference
  const [dotPhase, setDotPhase] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => setDotPhase(p => (p + 1) % 3), 467)
    return () => clearInterval(iv)
  }, [])

  // Track fill height based on currentStep
  const trackHeight = currentStep === 0 ? '8%' : currentStep === 1 ? '50%' : '100%'

  return (
    <div className={styles.loader}>
      {/* Drifting particles */}
      {!reduced && PARTICLES.map((p, i) => (
        <motion.div
          key={i}
          className={styles.particle}
          style={{ width: p.w, height: p.h, left: p.left, top: p.top }}
          animate={{ opacity: [0, 0.5, 0.5, 0], y: [0, -40] }}
          transition={{ duration: p.dur, repeat: Infinity, ease: 'easeInOut', delay: p.delay }}
        />
      ))}

      <div className={styles.content}>
        {/* ── LOGO WRAP ── */}
        <div className={styles.logoWrap}>
          {/* Breathing glow orb */}
          {!reduced && (
            <motion.div
              className={styles.glow}
              animate={{ opacity: [0.35, 0.8, 0.35], scale: [0.92, 1.15, 0.92] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}

          <DTLogo size={200} animated={!reduced} bg="var(--dt-bg)" />
        </div>

        {/* ── TITLE ── */}
        <motion.div
          className={styles.title}
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut', delay: 1.7 }}
        >
          {title}
          <span className={styles.dots} aria-hidden="true">
            {[0, 1, 2].map(i => (
              <motion.i
                key={i}
                animate={{ opacity: [0.2, 1, 0.2] }}
                transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.2 }}
              >.</motion.i>
            ))}
          </span>
        </motion.div>

        {/* ── SUBTITLE ── */}
        <motion.p
          className={styles.subtitle}
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut', delay: 1.95 }}
        >
          {subtitle}
        </motion.p>

        {/* ── STEPS ── */}
        <ul className={styles.steps}>
          {/* Vertical track */}
          <div className={styles.track}>
            <motion.div
              className={styles.trackFill}
              animate={{ height: trackHeight }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </div>

          {steps.map((step, i) => {
            const isDone   = currentStep > i
            const isActive = currentStep === i

            return (
              <motion.li
                key={i}
                className={styles.step}
                initial={reduced ? false : { opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, ease: 'easeOut', delay: 2.15 + i * 0.15 }}
              >
                {/* Dot */}
                <span className={styles.dotWrap}>
                  <AnimatePresence mode="wait">
                    {isDone ? (
                      <motion.span
                        key="done"
                        className={`${styles.dot} ${styles.dotDone}`}
                        initial={{ scale: 0.6 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                      >
                        <Check />
                      </motion.span>
                    ) : isActive ? (
                      <motion.span
                        key="active"
                        className={`${styles.dot} ${styles.dotActive}`}
                        initial={{ scale: 0.8 }}
                        animate={
                          reduced
                            ? { scale: 1 }
                            : { boxShadow: [
                                '0 0 0 0 rgb(var(--dt-acc-rgb) / 0.5)',
                                '0 0 0 6px rgb(var(--dt-acc-rgb) / 0)',
                                '0 0 0 0 rgb(var(--dt-acc-rgb) / 0)',
                              ] }
                        }
                        transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
                      />
                    ) : (
                      <motion.span
                        key="idle"
                        className={`${styles.dot} ${styles.dotIdle}`}
                        initial={{ scale: 0.8 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.2 }}
                      />
                    )}
                  </AnimatePresence>
                </span>

                {/* Label */}
                <span className={`${styles.label} ${isActive || isDone ? styles.labelActive : ''}`}>
                  {step}
                </span>
              </motion.li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
