import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { getLang, useI18n } from '../i18n'
import { useChart } from '../lib/chartTheme'
import type { CountRow } from '../types'

interface CardProps {
  title: string
  subtitle?: string
  children: ReactNode
  /** The same numbers as a table: readable without colour, hover or a mouse */
  table: { columns: string[]; rows: (string | number)[][] }
}

/** A white card with a chart and a "View as table" twin underneath. */
export function ChartCard({ title, subtitle, children, table }: CardProps) {
  const { t, num } = useI18n()
  return (
    <section className="space-y-3 card p-5">
      <div>
        <h2 className="font-semibold text-slate-900">{title}</h2>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
      {children}
      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-800">{t('chart.table')}</summary>
        <table className="mt-2 w-full text-left text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500">
              {table.columns.map((c, i) => <th key={c} className={`py-1 font-medium ${i > 0 ? 'text-right' : ''}`}>{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={String(row[0])} className="border-b border-slate-100">
                {row.map((cell, i) => <td key={i} className={`py-1 ${i > 0 ? 'text-right' : ''}`}>{typeof cell === 'number' ? num(cell) : cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

/** Tooltip: the value is the strong part, the name is secondary; a short line in the series colour is the key. */
export function ChartTooltip({ active, payload, label }: TooltipContentProps) {
  // Recharts calls this as a plain function (not a component), so it reads the language directly instead of a hook
  const num = (n: number) => new Intl.NumberFormat(getLang() === 'ne' ? 'ne-NP' : 'en-GB').format(n)
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md border border-slate-200 bg-surface px-3 py-2 text-xs shadow-md">
      <p className="mb-1 text-slate-500">{label}</p>
      {payload.map((item) => (
        <p key={String(item.dataKey)} className="flex items-center gap-2">
          <span className="h-0.5 w-3 rounded" style={{ backgroundColor: item.color }} aria-hidden />
          <span className="font-semibold text-slate-900">{typeof item.value === 'number' ? num(item.value) : item.value}</span>
          <span className="text-slate-500">{item.name}</span>
        </p>
      ))}
    </div>
  )
}

/**
 * Horizontal bars, one colour, value at the bar tip. Rows stay in the order given
 * (lifecycle order for statuses, largest first for everything else).
 */
export function RankedBars({ rows, valueName }: { rows: CountRow[]; valueName: string }) {
  const { chart: CHART, tick: tickStyle } = useChart()
  const { num } = useI18n()
  const height = rows.length * CHART.rowHeight + 30 // + room for the number axis
  return (
    <BarChart data={rows} layout="vertical" responsive style={{ width: '100%', height }}
      margin={{ top: 0, right: 32, bottom: 0, left: 0 }}>
      <CartesianGrid horizontal={false} stroke={CHART.grid} />
      <XAxis type="number" allowDecimals={false} tick={tickStyle} tickFormatter={num} stroke={CHART.axis} tickLine={false} />
      <YAxis type="category" dataKey="label" width="auto" tick={tickStyle} stroke={CHART.axis} tickLine={false} />
      <Tooltip content={ChartTooltip} cursor={{ fill: CHART.hover }} />
      {/* radius: square where the bar starts, 4px rounded at the data end */}
      <Bar dataKey="count" name={valueName} fill={CHART.series1} barSize={CHART.barSize} radius={[0, 4, 4, 0]}
        isAnimationActive={false}>
        <LabelList dataKey="count" position="right" fill={CHART.textPrimary} fontSize={12} formatter={(v) => num(Number(v))} />
      </Bar>
    </BarChart>
  )
}
