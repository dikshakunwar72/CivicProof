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
