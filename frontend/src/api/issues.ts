import type { IssueDetail, IssueFilters, IssueSummary } from '../types'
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
