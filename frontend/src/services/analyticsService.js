import apiClient from './apiClient.js'

export const analyticsService = {
  getSystemHealth: (signal) => {
    const apiUrl = new URL(apiClient.defaults.baseURL, window.location.origin)
    return apiClient.get('/health', { baseURL: apiUrl.origin, signal, timeout: 5000 })
  },
  getDashboard: () => apiClient.get('/analytics/dashboard'),
  getMissionStatus: () => apiClient.get('/analytics/mission-status'),
  getCoralHealth: () => apiClient.get('/analytics/coral-health'),
  getTeamSpecialization: () => apiClient.get('/analytics/team-specialization'),
  getReefsByCountry: () => apiClient.get('/analytics/reefs-by-country'),
}
