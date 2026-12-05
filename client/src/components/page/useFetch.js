// Loads JSON from the API for a page: returns { data, isLoading, error, reload }.
// Pass null as the path to skip loading (for example while a slug is missing).

import { useEffect, useState } from 'react'
import { api } from '../../lib/api.js'

export function useFetch(path) {
  const [data, setData] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(path))
  const [error, setError] = useState('')
  const [errorStatus, setErrorStatus] = useState(0)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!path) {
      return
    }
    let isCurrent = true
    setIsLoading(true)
    setError('')
    setErrorStatus(0)

    api(path)
      .then((result) => {
        if (isCurrent) {
          setData(result)
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(requestError.message)
          setErrorStatus(requestError.status || 0)
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false)
        }
      })

    // A newer request replaces this one, so its late answer is ignored
    return () => {
      isCurrent = false
    }
  }, [path, reloadKey])

  function reload() {
    setReloadKey(reloadKey + 1)
  }

  return { data, isLoading, error, errorStatus, reload }
}
