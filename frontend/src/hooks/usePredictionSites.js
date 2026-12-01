import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { predictionError, predictionService } from '../services/predictionService.js'

export function usePredictionSites() {
  const [state, setState] = useState({ sites: [], loading: true, error: '' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const request = new AbortController()
    predictionService.getSites(request.signal).then((sites) => {
      if (!request.signal.aborted) setState({ sites, loading: false, error: '' })
    }).catch(async (error) => {
      const message = await predictionError(error)
      if (!request.signal.aborted) {
        setState({ sites: [], loading: false, error: message })
        toast.error(message)
      }
    })
    return () => request.abort()
  }, [attempt])

  function retry() {
    setState({ sites: [], loading: true, error: '' })
    setAttempt((value) => value + 1)
  }

  return { ...state, retry }
}
