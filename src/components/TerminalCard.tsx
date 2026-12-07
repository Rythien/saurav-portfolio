import { motion, useInView } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { DUR, EASE, STAGGER, TERMINAL, ms, prefersReducedMotion } from '../lib/motion'

export type TerminalLine = { cmd: string; out: string[] }

type TerminalCardProps = { lines: TerminalLine[]; title?: string }

/** Terminal that types commands and reveals output when scrolled into view. Reduced motion: shown complete. */
export default function TerminalCard({ lines, title = 'saurav@sydney: ~' }: TerminalCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-100px' })
  const [reduce] = useState(prefersReducedMotion)
  const [lineIdx, setLineIdx] = useState(() => (reduce ? lines.length : 0))
  const [chars, setChars] = useState(0)

  useEffect(() => {
    if (!inView || reduce || lineIdx >= lines.length) return
    const cmd = lines[lineIdx].cmd
    if (chars < cmd.length) {
      const t = setTimeout(() => setChars((c) => c + 1), ms(TERMINAL.charInterval))
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => {
      setLineIdx((i) => i + 1)
      setChars(0)
    }, ms(TERMINAL.linePause))
    return () => clearTimeout(t)
  }, [inView, lineIdx, chars, lines, reduce])

  return (
    <div ref={ref} className="overflow-clip rounded-2xl bg-stage font-mono text-[0.875rem] text-paper">
      <div className="flex items-center gap-2 border-b border-paper/15 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-signal" />
        <span className="h-2.5 w-2.5 rounded-full bg-paper/50" />
        <span className="h-2.5 w-2.5 rounded-full bg-paper/50" />
        <span className="ml-3">{title}</span>
      </div>
      {/*
        Every line is laid out from the start (not-yet-typed lines are visibility: hidden),
        so the card is its final height before typing begins and never shifts the page.
      */}
      <div className="space-y-3 p-5 leading-relaxed">
        {lines.map((l, i) => {
          const pending = i > lineIdx
          const typing = !reduce && i === lineIdx
          const showOut = reduce || i < lineIdx
          return (
            <div key={l.cmd} className={pending ? 'invisible' : undefined}>
              <p>
                <span className="text-signal">➜</span> ~ {typing ? l.cmd.slice(0, chars) : l.cmd}
                {typing && <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-pulse bg-paper" />}
              </p>
              {l.out.map((o, j) =>
                showOut ? (
                  <motion.p
                    key={o}
                    initial={reduce ? false : { opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: j * STAGGER.standard, duration: DUR.quick, ease: EASE.enter.bezier }}
                    className="whitespace-pre-wrap pl-5 text-paper/85"
                  >
                    {o}
                  </motion.p>
                ) : (
                  <p key={o} className="invisible whitespace-pre-wrap pl-5">
                    {o}
                  </p>
                ),
              )}
            </div>
          )
        })}
        <p className={lineIdx >= lines.length ? undefined : 'invisible'}>
          <span className="text-signal">➜</span> ~{' '}
          <span className="inline-block h-4 w-2 translate-y-0.5 animate-pulse bg-paper" />
        </p>
      </div>
    </div>
  )
}
