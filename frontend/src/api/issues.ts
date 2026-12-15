import type { Category, IssueDetail, IssueFilters, IssueImage, IssueSummary } from '../types'
import { api } from './client'

export async function listIssues(filters: IssueFilters = {}): Promise<IssueSummary[]> {
  // Drop empty filters so the URL stays clean: /issues/?category=road
  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v))
  const { data } = await api.get<IssueSummary[]>('/issues/', { params })
  return data
}

export async function getIssue(caseId: string): Promise<IssueDetail> {
  const { data } = await api.get<IssueDetail>(`/issues/${caseId}/`)
  return data
}

export interface NewIssue {
  title: string
  description: string
  category: Category
  latitude: string
  longitude: string
  area: string
}

export async function createIssue(payload: NewIssue): Promise<IssueDetail> {
  const { data } = await api.post<IssueDetail>('/issues/', payload)
  return data
}

/** Files can't be sent as JSON: they go as multipart/form-data, like a classic HTML form. */
export async function uploadIssueImage(caseId: string, file: File): Promise<IssueImage> {
  const form = new FormData()
  form.append('image', file)
  const { data } = await api.post<IssueImage>(`/issues/${caseId}/images/`, form)
  return data
}
