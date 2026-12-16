import { CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, BadgeCheck, CalendarCheck, FileText, Scale, Timer, type LucideIcon } from 'lucide-react'
import { getAnalytics } from '../api/issues'
import { ChartCard, ChartTooltip, RankedBars } from '../components/Charts'
import { PageHeader } from '../components/PageHeader'
import { ErrorBox, Loading } from '../components/States'
import { CHART, tickStyle } from '../lib/chartTheme'
import { useApi, usePageTitle } from '../lib/hooks'
import type { Analytics } from '../types'

const weekLabel = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** Public accountability numbers. Every figure comes from the same records the case pages show. */
export function AnalyticsPage() {
  usePageTitle('Analytics')
  const { data, error, reload } = useApi('analytics', getAnalytics)
  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (!data) return <Loading text="Loading analytics…" />

  return (
    <div className="rise space-y-6">
      <PageHeader overlap eyebrow="Open data" icon={Activity} title="Accountability analytics"
        subtitle="How many problems are reported, how fast officials respond, and how often citizens accept their fixes." />

      <KpiRow data={data} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ChartCard title="Cases by stage" subtitle="Where every case is right now, in lifecycle order"
          table={{ columns: ['Stage', 'Cases'], rows: data.by_status.map((r) => [r.label, r.count]) }}>
          <RankedBars rows={data.by_status} valueName="cases" />
        </ChartCard>

        <ChartCard title="Reported vs verified, per week"
          subtitle="Verified = citizens confirmed the fix. Weeks start on the date shown."
          table={{
            columns: ['Week of', 'Reported', 'Verified'],
            rows: data.weekly.map((w) => [weekLabel(w.week_start), w.reported, w.verified]),
          }}>
          <WeeklyTrend weekly={data.weekly} />
        </ChartCard>

        <ChartCard title="Reports by category" subtitle="Largest first"
          table={{ columns: ['Category', 'Reports'], rows: data.by_category.map((r) => [r.label, r.count]) }}>
          <RankedBars rows={data.by_category} valueName="reports" />
        </ChartCard>

        <ChartCard title="Reports by place" subtitle="Municipality, from the reported area"
          table={{ columns: ['Place', 'Reports'], rows: data.by_place.map((r) => [r.label, r.count]) }}>
          <RankedBars rows={data.by_place} valueName="reports" />
        </ChartCard>
      </div>

      <p className="text-xs text-slate-500">
        Updated {new Date(data.generated_at).toLocaleString('en-GB')}. Medians are used instead of averages,
        so one very slow case can't hide how long a typical case takes.
      </p>
    </div>
  )
}

function KpiRow({ data }: { data: Analytics }) {
  const { totals, speed, claims } = data
  const tiles: { label: string; value: string; note: string; icon: LucideIcon; tint: string }[] = [
    { label: 'Reports', value: String(totals.reported), note: `${totals.open} still open`, icon: FileText, tint: 'bg-slate-100 text-slate-700' },
    { label: 'Verified by citizens', value: String(totals.verified), note: 'closed only after citizens confirmed', icon: BadgeCheck, tint: 'bg-emerald-100 text-emerald-700' },
    {
      label: 'Fix claims accepted',
      value: claims.acceptance_rate === null ? '-' : `${claims.acceptance_rate}%`,
      note: `${claims.accepted} accepted · ${claims.disputed} disputed · ${claims.pending} waiting`,
      icon: Scale, tint: 'bg-violet-100 text-violet-700',
    },
    {
      label: 'First official response',
      value: speed.median_hours_to_first_response === null ? '-' : `${speed.median_hours_to_first_response} h`,
      note: 'median time after a report', icon: Timer, tint: 'bg-sky-100 text-sky-700',
    },
    {
      label: 'Report to verified fix',
      value: speed.median_days_to_verified === null ? '-' : `${speed.median_days_to_verified} days`,
      note: 'median, for verified cases', icon: CalendarCheck, tint: 'bg-amber-100 text-amber-800',
    },
  ]
  return (
    // -mt-16: the tiles overlap the bottom of the dark header band
    <dl className="relative -mt-16 grid grid-cols-2 gap-3 px-3 sm:-mt-20 sm:px-6 md:grid-cols-3 lg:grid-cols-5">
      {tiles.map((t, i) => (
        <div key={t.label} className="rise card flex flex-col gap-3 p-4" style={{ animationDelay: `${80 + i * 60}ms` }}>
          <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${t.tint}`}>
            <t.icon className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <dt className="text-xs font-semibold text-slate-500">{t.label}</dt>
            <dd className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900">{t.value}</dd>
            <dd className="mt-1 text-xs text-slate-500">{t.note}</dd>
          </div>
        </div>
      ))}
    </dl>
  )
}

function WeeklyTrend({ weekly }: { weekly: Analytics['weekly'] }) {
  const rows = weekly.map((w) => ({ ...w, week: weekLabel(w.week_start) }))
  // A 2px ring in the card colour keeps each dot readable where the two lines cross
  const dot = (color: string) => ({ r: 4, fill: color, stroke: CHART.surface, strokeWidth: 2 })
  return (
    <LineChart data={rows} responsive style={{ width: '100%', height: 260 }}
      margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
      <CartesianGrid vertical={false} stroke={CHART.grid} />
      <XAxis dataKey="week" tick={tickStyle} stroke={CHART.axis} tickLine={false} />
      <YAxis allowDecimals={false} width="auto" tick={tickStyle} stroke={CHART.axis} tickLine={false} />
      {/* The crosshair: hover anywhere on a week to read both values */}
      <Tooltip content={ChartTooltip} cursor={{ stroke: CHART.axis, strokeWidth: 1 }} />
      {/* The coloured line identifies the series; the text itself stays in the normal text colour */}
      <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }}
        formatter={(value) => <span style={{ color: CHART.textSecondary }}>{value}</span>} />
      <Line dataKey="reported" name="Reported" stroke={CHART.series1} strokeWidth={2} dot={dot(CHART.series1)}
        activeDot={{ ...dot(CHART.series1), r: 5 }} isAnimationActive={false} />
      <Line dataKey="verified" name="Verified" stroke={CHART.series2} strokeWidth={2} dot={dot(CHART.series2)}
        activeDot={{ ...dot(CHART.series2), r: 5 }} isAnimationActive={false} />
    </LineChart>
  )
}
