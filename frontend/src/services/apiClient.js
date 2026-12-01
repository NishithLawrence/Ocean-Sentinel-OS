import axios from 'axios'
import { clearStoredSession, getToken } from '../utils/tokenStorage.js'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'https://ocean-sentinel-api.onrender.com/api/v1',
})

apiClient.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearStoredSession()
      if (window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
    }
    return Promise.reject(error)
  },
)

export default apiClient
