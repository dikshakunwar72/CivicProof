import {
  CircleHelp, Construction, Droplets, Landmark, Lightbulb, Trash2, Waves, type LucideIcon,
} from 'lucide-react'
import type { Category } from '../types'

// One icon per category, so people recognise a problem type at a glance (and without reading)
export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  road: Construction,
  streetlight: Lightbulb,
  drainage: Waves,
  water: Droplets,
  waste: Trash2,
  public_facility: Landmark,
  other: CircleHelp,
}
