// One place for chart colours and sizes, so every chart looks like part of the same system.
// Series colours are a validated colour-blind-safe pair (blue, orange), checked against our white card surface.

export const CHART = {
  series1: '#257de0', // blue: the main series (and the only colour for single-series charts)
  series2: '#f47230', // orange: the second series
  surface: '#ffffff', // card background: used for the 2px ring around line dots
  grid: '#e7e7e7', // hairline gridlines, quiet on purpose
  axis: '#c2c2c2',
  textPrimary: '#191919',
  textSecondary: '#666666',
  hover: '#f1f5f9', // soft wash behind the hovered bar row
  barSize: 16, // thin bars (never thicker than 24px)
  rowHeight: 32, // vertical space per bar in horizontal bar charts
} as const

export const tickStyle = { fill: CHART.textSecondary, fontSize: 12 }
