import { useTheme } from './theme'

// One place for chart colours and sizes, so every chart looks like part of the same system.
// The series colours are a validated colour-blind-safe pair (blue, orange). They passed the checks
// against BOTH card surfaces (white, and the dark #111d26), so they stay the same in dark mode;
// only the quiet parts (grid, axes, text, hover wash) get their own dark versions.

const SHARED = {
  series1: '#257de0', // blue: the main series (and the only colour for single-series charts)
  series2: '#f47230', // orange: the second series
  barSize: 16, // thin bars (never thicker than 24px)
  rowHeight: 32, // vertical space per bar in horizontal bar charts
}

const LIGHT = {
  ...SHARED,
  surface: '#ffffff', // card background: used for the 2px ring around line dots
  grid: '#e7e7e7', // hairline gridlines, quiet on purpose
  axis: '#c2c2c2',
  textPrimary: '#191919',
  textSecondary: '#666666',
  hover: '#f1f5f9', // soft wash behind the hovered bar row
}

const DARK: typeof LIGHT = {
  ...SHARED,
  surface: '#111d26',
  grid: '#223340',
  axis: '#475866',
  textPrimary: '#eef3f6',
  textSecondary: '#9fb0bc',
  hover: '#1b2c38',
}

export type ChartColors = typeof LIGHT

/** The chart colours for the current theme (re-renders the chart when the theme switches). */
export function useChart() {
  const { theme } = useTheme()
  const chart = theme === 'dark' ? DARK : LIGHT
  return { chart, tick: { fill: chart.textSecondary, fontSize: 12 } }
}
