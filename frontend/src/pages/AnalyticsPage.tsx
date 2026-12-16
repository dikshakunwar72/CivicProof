import { CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, BadgeCheck, CalendarCheck, FileText, Scale, Timer, type LucideIcon } from 'lucide-react'
import { getAnalytics } from '../api/issues'
import { ChartCard, ChartTooltip, RankedBars } from '../components/Charts'
import { PageHeader } from '../components/PageHeader'
import { ErrorBox, Loading } from '../components/States'
import { useI18n } from '../i18n'
import { useChart } from '../lib/chartTheme'
import { useApi, usePageTitle } from '../lib/hooks'
import type { Analytics, Category, CountRow, Status } from '../types'

// "2026-12-07" → "7 Dec" / "७ डिसेम्बर" (the T00:00 keeps it on the local day)
const weekLabel = (iso: string, locale: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short' })

/** Public accountability numbers. Every figure comes from the same records the case pages show. */
export function AnalyticsPage() {
  const { t, locale, status, category, date } = useI18n()
  usePageTitle(t('an.pageTitle'))
  const { data, error, reload } = useApi('analytics', getAnalytics)
  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (!data) return <Loading text={t('an.loading')} />

  // The server sends English labels; re-label each row from its code in the chosen language
  const byStatus: CountRow[] = data.by_status.map((r) => ({ ...r, label: r.key ? status(r.key as Status) : r.label }))
  const byCategory: CountRow[] = data.by_category.map((r) => ({ ...r, label: r.key ? category(r.key as Category) : r.label }))
  const byPlace: CountRow[] = data.by_place.map((r) => ({ ...r, label: r.label === 'Other' ? t('an.other') : r.label }))

  return (
    <div className="rise space-y-6">
      <PageHeader overlap eyebrow={t('an.eyebrow')} icon={Activity} title={t('an.title')}
        subtitle={t('an.subtitle')} />

      <KpiRow data={data} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ChartCard title={t('chart.stage')} subtitle={t('chart.stageSub')}
          table={{ columns: [t('chart.stageCol'), t('chart.casesCol')], rows: byStatus.map((r) => [r.label, r.count]) }}>
          <RankedBars rows={byStatus} valueName={t('chart.casesName')} />
        </ChartCard>

        <ChartCard title={t('chart.weekly')}
          subtitle={t('chart.weeklySub')}
          table={{
            columns: [t('chart.weekOf'), t('chart.reported'), t('chart.verified')],
            rows: data.weekly.map((w) => [weekLabel(w.week_start, locale), w.reported, w.verified]),
          }}>
          <WeeklyTrend weekly={data.weekly} />
        </ChartCard>

        <ChartCard title={t('chart.category')} subtitle={t('chart.categorySub')}
          table={{ columns: [t('chart.categoryCol'), t('chart.reportsCol')], rows: byCategory.map((r) => [r.label, r.count]) }}>
          <RankedBars rows={byCategory} valueName={t('chart.reportsName')} />
        </ChartCard>

        <ChartCard title={t('chart.place')} subtitle={t('chart.placeSub')}
          table={{ columns: [t('chart.placeCol'), t('chart.reportsCol')], rows: byPlace.map((r) => [r.label, r.count]) }}>
          <RankedBars rows={byPlace} valueName={t('chart.reportsName')} />
        </ChartCard>
      </div>

      <p className="text-xs text-slate-500">
        {t('an.footer', { date: date(data.generated_at) })}
      </p>
    </div>
  )
}

function KpiRow({ data }: { data: Analytics }) {
  const { totals, speed, claims } = data
  const { t, num } = useI18n()
  const tiles: { label: string; value: string; note: string; icon: LucideIcon; tint: string }[] = [
    { label: t('kpi.reports'), value: num(totals.reported), note: t('kpi.open', { n: totals.open }), icon: FileText, tint: 'bg-slate-100 text-slate-700' },
    { label: t('kpi.verified'), value: num(totals.verified), note: t('kpi.verifiedNote'), icon: BadgeCheck, tint: 'bg-emerald-100 text-emerald-700' },
    {
      label: t('kpi.accepted'),
      value: claims.acceptance_rate === null ? '-' : `${num(claims.acceptance_rate)}%`,
      note: t('kpi.acceptedNote', { a: claims.accepted, d: claims.disputed, p: claims.pending }),
      icon: Scale, tint: 'bg-violet-100 text-violet-700',
    },
    {
      label: t('kpi.response'),
      value: speed.median_hours_to_first_response === null ? '-' : t('kpi.hours', { n: speed.median_hours_to_first_response }),
      note: t('kpi.responseNote'), icon: Timer, tint: 'bg-sky-100 text-sky-700',
    },
    {
      label: t('kpi.toFix'),
      value: speed.median_days_to_verified === null ? '-' : t('kpi.days', { n: speed.median_days_to_verified }),
      note: t('kpi.toFixNote'), icon: CalendarCheck, tint: 'bg-amber-100 text-amber-800',
    },
  ]
  return (
    // -mt-16: the tiles overlap the bottom of the dark header band
    <dl className="relative -mt-16 grid grid-cols-2 gap-3 px-3 sm:-mt-20 sm:px-6 md:grid-cols-3 lg:grid-cols-5">
      {tiles.map((tile, i) => (
        <div key={tile.label} className="rise card flex flex-col gap-3 p-4" style={{ animationDelay: `${80 + i * 60}ms` }}>
          <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tile.tint}`}>
            <tile.icon className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <dt className="text-xs font-semibold text-slate-500">{tile.label}</dt>
            <dd className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900">{tile.value}</dd>
            <dd className="mt-1 text-xs text-slate-500">{tile.note}</dd>
          </div>
        </div>
      ))}
    </dl>
  )
}

function WeeklyTrend({ weekly }: { weekly: Analytics['weekly'] }) {
  const { t, locale, num } = useI18n()
  const { chart: CHART, tick: tickStyle } = useChart()
  const rows = weekly.map((w) => ({ ...w, week: weekLabel(w.week_start, locale) }))
  // A 2px ring in the card colour keeps each dot readable where the two lines cross
  const dot = (color: string) => ({ r: 4, fill: color, stroke: CHART.surface, strokeWidth: 2 })
  return (
    <LineChart data={rows} responsive style={{ width: '100%', height: 260 }}
      margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
      <CartesianGrid vertical={false} stroke={CHART.grid} />
      <XAxis dataKey="week" tick={tickStyle} stroke={CHART.axis} tickLine={false} />
      <YAxis allowDecimals={false} width="auto" tick={tickStyle} tickFormatter={num} stroke={CHART.axis} tickLine={false} />
      {/* The crosshair: hover anywhere on a week to read both values */}
      <Tooltip content={ChartTooltip} cursor={{ stroke: CHART.axis, strokeWidth: 1 }} />
      {/* The coloured line identifies the series; the text itself stays in the normal text colour */}
      <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }}
        formatter={(value) => <span style={{ color: CHART.textSecondary }}>{value}</span>} />
      <Line dataKey="reported" name={t('chart.reported')} stroke={CHART.series1} strokeWidth={2} dot={dot(CHART.series1)}
        activeDot={{ ...dot(CHART.series1), r: 5 }} isAnimationActive={false} />
      <Line dataKey="verified" name={t('chart.verified')} stroke={CHART.series2} strokeWidth={2} dot={dot(CHART.series2)}
        activeDot={{ ...dot(CHART.series2), r: 5 }} isAnimationActive={false} />
    </LineChart>
  )
}
