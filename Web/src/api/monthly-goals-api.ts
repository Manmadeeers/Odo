import { apiRequest } from './http'

export interface RideMetrics {
  paceSecondsPerKm: number | null
  speedKmh: number | null
  distanceKm: number | null
}

export interface MonthlyProgress {
  month: string
  goals: RideMetrics
  actual: RideMetrics
}

export const monthlyGoalsApi = {
  read(token: string, month: string) {
    return apiRequest<MonthlyProgress>(`/activities/goals/${month}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  },

  save(token: string, month: string, goals: RideMetrics) {
    return apiRequest<RideMetrics>(`/activities/goals/${month}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(goals),
    })
  },
}
