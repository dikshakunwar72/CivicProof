import type { Department, IssueDetail, IssueFilters, IssueStats, Status, User } from '../types'
import { api } from './client'

export async function changeStatus(caseId: string, status: Status, note: string): Promise<IssueDetail> {
  const { data } = await api.post<IssueDetail>(`/issues/${caseId}/status/`, { status, note })
  return data
}

export async function assignIssue(
  caseId: string, department: number, assignedTo: number | null, note: string,
): Promise<IssueDetail> {
  const { data } = await api.post<IssueDetail>(`/issues/${caseId}/assign/`, {
    department, assigned_to: assignedTo, note,
  })
  return data
}

export async function listDepartments(): Promise<Department[]> {
  const { data } = await api.get<Department[]>('/departments/')
  return data
}

export async function listStaff(): Promise<User[]> {
  const { data } = await api.get<User[]>('/auth/staff/')
  return data
}

export async function getStats(filters: IssueFilters = {}): Promise<IssueStats> {
  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v))
  const { data } = await api.get<IssueStats>('/issues/stats/', { params })
  return data
}

/** Completion evidence: the "after" photo plus what was done. Moves the case to awaiting verification. */
export async function submitEvidence(caseId: string, photo: File, note: string): Promise<IssueDetail> {
  const form = new FormData()
  form.append('image', photo)
  form.append('note', note)
  const { data } = await api.post<IssueDetail>(`/issues/${caseId}/evidence/`, form)
  return data
}
