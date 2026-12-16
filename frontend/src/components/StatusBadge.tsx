import { useI18n } from '../i18n'
import { STATUS_COLORS, STATUS_STYLES } from '../lib/labels'
import type { Status } from '../types'

interface Props {
  status: Status
  /** Solid white background, for placing the badge on top of a photo */
  onImage?: boolean
}

/** Status pill with a coloured dot (the same colour as the map pin for that status). */
export function StatusBadge({ status, onImage = false }: Props) {
  const { status: statusLabel } = useI18n()
  const look = onImage ? 'bg-surface/95 text-slate-800 ring-black/5 shadow-sm backdrop-blur' : STATUS_STYLES[status]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${look}`}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[status] }} aria-hidden />
      {statusLabel(status)}
    </span>
  )
}
