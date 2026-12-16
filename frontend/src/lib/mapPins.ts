import { divIcon, type DivIcon } from 'leaflet'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Category, Status } from '../types'
import { CATEGORY_ICONS } from './icons'
import { STATUS_COLORS } from './labels'

// Cases that need someone's attention pulse gently on the map
const ATTENTION: Status[] = ['disputed', 'awaiting_verification']

const cache = new Map<string, DivIcon>()

/**
 * A teardrop map pin: status colour, category icon inside, optional pulse ring.
 * Leaflet pins are plain HTML (a "DivIcon"), so the React icon is rendered to an HTML string once
 * and cached: there are only a few dozen combinations of status × category × active.
 */
export function issuePin(status: Status, category: Category, active = false): DivIcon {
  const key = `${status}|${category}|${active}`
  let icon = cache.get(key)
  if (!icon) {
    const svg = renderToStaticMarkup(createElement(CATEGORY_ICONS[category], { size: 15, strokeWidth: 2.5, color: 'white' }))
    const classes = ['cp-pin', active && 'cp-pin--active', ATTENTION.includes(status) && 'cp-pin--pulse'].filter(Boolean).join(' ')
    icon = divIcon({
      className: 'cp-pin-wrap', // replaces Leaflet's default white square
      html: `<div class="${classes}" style="--pin:${STATUS_COLORS[status]}"><span class="cp-pin__icon">${svg}</span></div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 40], // the tip of the teardrop sits on the exact location
      popupAnchor: [0, -38],
    })
    cache.set(key, icon)
  }
  return icon
}
