import type { User } from '../types'
import { api } from './client'

export interface RegisterData {
  username: string
  email: string
  password: string
  first_name?: string
  last_name?: string
  phone?: string
}

export async function login(username: string, password: string) {
  const { data } = await api.post<{ access: string; refresh: string }>('/auth/login/', { username, password })
  return data
}

export async function register(payload: RegisterData) {
  await api.post('/auth/register/', payload)
}

export async function fetchMe(): Promise<User> {
  const { data } = await api.get<User>('/auth/me/')
  return data
}
