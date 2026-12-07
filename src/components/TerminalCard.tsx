import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

export type TerminalLine = { cmd: string; out: string[] }

type TerminalCardProps = { lines: TerminalLine[]; title?: string }

const TYPE_MS = 32

/** Terminal that types commands and reveals output when scrolled into view. */
export default function TerminalCard({ lines, title = 'saurav@sydney: ~' }: TerminalCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-100px' })
  const reduce = useReducedMotion()
  const [lineIdx, setLineIdx] = useState(0)
  const [chars, setChars] = useState(0)

  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setLineIdx(lines.length)
      return
    }
    if (lineIdx >= lines.length) return
    const cmd = lines[lineIdx].cmd
    if (chars < cmd.length) {
      const t = setTimeout(() => setChars((c) => c + 1), TYPE_MS)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => {
      setLineIdx((i) => i + 1)
      setChars(0)
    }, 480)
    return () => clearTimeout(t)
  }, [inView, lineIdx, chars, lines, reduce])

  return (
    <div
      ref={ref}
      className="overflow-hidden border border-fg/10 bg-[#0c0c0c] font-mono text-[13px] shadow-lift"
    >
      <div className="flex items-center gap-2 border-b border-fg/10 bg-fg/[0.03] px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-3 text-xs text-fg/40">{title}</span>
      </div>
      <div className="min-h-[260px] space-y-3 p-5 leading-relaxed">
        {lines.map((l, i) => {
          if (i > lineIdx) return null
          const typing = !reduce && i === lineIdx
          const showOut = reduce || i < lineIdx
          return (
            <div key={l.cmd}>
              <p className="text-fg">
                <span className="text-brass">➜</span> <span className="text-muted">~</span>{' '}
                {typing ? l.cmd.slice(0, chars) : l.cmd}
                {typing && (
                  <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-pulse bg-fg" />
                )}
              </p>
              {showOut &&
                l.out.map((o, j) => (
                  <motion.p
                    key={o}
                    initial={reduce ? false : { opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: j * 0.06 }}
                    className="whitespace-pre-wrap pl-5 text-fg/55"
                  >
                    {o}
                  </motion.p>
                ))}
            </div>
          )
        })}
        {lineIdx >= lines.length && (
          <p className="text-fg">
            <span className="text-brass">➜</span> <span className="text-muted">~</span>{' '}
            <span className="inline-block h-4 w-2 translate-y-0.5 animate-pulse bg-fg" />
          </p>
        )}
      </div>
    </div>
  )
}
