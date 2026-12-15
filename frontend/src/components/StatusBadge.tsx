import { STATUS_STYLES } from '../lib/labels'
import type { Status } from '../types'

interface Props {
  status: Status
  label: string
}

export function StatusBadge({ status, label }: Props) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLES[status]}`}
    >
      {label}
    </span>
  )
}
