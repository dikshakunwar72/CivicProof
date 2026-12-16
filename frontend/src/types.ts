// TypeScript shapes of the JSON our Django API returns.
// If the backend serializers change, update these so the compiler catches mistakes.

export type Category =
  | 'road'
  | 'streetlight'
  | 'drainage'
  | 'water'
  | 'waste'
  | 'public_facility'
  | 'other'

export type Status =
  | 'submitted'
  | 'under_review'
  | 'assigned'
  | 'in_progress'
  | 'awaiting_verification'
  | 'disputed'
  | 'verified'
  | 'rejected'

export type Role = 'citizen' | 'authority' | 'admin'

export interface User {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
  phone: string
  role: Role
}

export interface IssueSummary {
  id: number
  case_id: string
  title: string
  category: Category
  category_label: string
  status: Status
  status_label: string
  latitude: string // Django sends decimals as strings to keep them exact
  longitude: string
  area: string
  reporter: string
  department: string | null
  thumbnail: string | null
  created_at: string
  updated_at: string
}

export interface IssueImage {
  id: number
  image_url: string
  uploaded_at: string
  /** Set for photos from elsewhere (e.g. demo photos): photographer + licence */
  credit: string
  credit_url: string
}

export interface TimelineEvent {
  id: number
  old_status: Status | ''
  old_status_label: string
  new_status: Status
  new_status_label: string
  note: string
  updated_by: string
  updated_by_role: Role
  created_at: string
}

export type Verdict = 'confirmed' | 'disputed'

/** A citizen's answer to one round of completion evidence */
export interface Verification {
  id: number
  verdict: Verdict
  verdict_label: string
  comment: string
  image_url: string // '' when no photo was attached
  credit: string
  credit_url: string
  citizen: string
  is_reporter: boolean
  created_at: string
}

/** The authority's proof that the work is done ("after" photo + explanation) */
export interface ResolutionEvidence {
  id: number
  note: string
  image_url: string
  credit: string
  credit_url: string
  submitted_by: string
  created_at: string
  verifications: Verification[]
}

export interface IssueDetail extends IssueSummary {
  description: string
  department_id: number | null
  assigned_to: string | null
  assigned_to_id: number | null
  images: IssueImage[]
  timeline: TimelineEvent[]
  /** Statuses the CURRENT user may move this issue to (computed by the backend) */
  available_status_changes: Status[]
  can_assign: boolean
  /** Every round of evidence, oldest first (a dispute leads to a new round) */
  evidence: ResolutionEvidence[]
  can_submit_evidence: boolean
  /** null = the current user may confirm/dispute now; otherwise the reason they can't */
  verify_blocked_reason: string | null
  /** Confirmations needed from citizens other than the reporter */
  confirmations_needed: number
}

export interface Department {
  id: number
  name: string
  municipality: string
  contact_email: string
  contact_phone: string
}

export interface IssueStats {
  total: number
  by_status: Record<Status, number>
}

export interface IssueFilters {
  category?: Category | ''
  status?: string
  area?: string
  search?: string
  department?: string
  assigned_to?: 'me' | ''
}

export interface CountRow {
  key?: string
  label: string
  count: number
}

/** GET /api/issues/analytics/ */
export interface Analytics {
  generated_at: string
  totals: {
    reported: number
    open: number
    verified: number
    awaiting_verification: number
    disputed: number
    rejected: number
  }
  speed: {
    median_hours_to_first_response: number | null
    median_days_to_verified: number | null
  }
  claims: {
    total: number
    accepted: number
    disputed: number
    pending: number
    /** % of decided "it's fixed" claims that citizens accepted; null if none decided yet */
    acceptance_rate: number | null
  }
  by_status: CountRow[]
  by_category: CountRow[]
  by_place: CountRow[]
  weekly: { week_start: string; reported: number; verified: number }[]
}
