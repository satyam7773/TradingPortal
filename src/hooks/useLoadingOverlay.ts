import { useState, useCallback } from 'react'

interface UseLoadingOverlayReturn {
  isLoading: boolean
  message: string
  startLoading: (msg?: string) => void
  stopLoading: () => void
  setMessage: (msg: string) => void
}

/**
 * Hook to manage loading overlay state
 * 
 * Usage Example:
 * ```
 * const { isLoading, message, startLoading, stopLoading } = useLoadingOverlay()
 * 
 * const handleViewClick = async () => {
 *   startLoading('Loading user details...')
 *   try {
 *     const data = await fetchUserData()
 *     // Process data
 *   } catch (error) {
 *     toast.error('Failed to load')
 *   } finally {
 *     stopLoading()
 *   }
 * }
 * 
 * return (
 *   <>
 *     <LoadingOverlay isVisible={isLoading} message={message} />
 *     <button onClick={handleViewClick} disabled={isLoading}>
 *       View
 *     </button>
 *   </>
 * )
 * ```
 */
interface LoadingState {
  isLoading: boolean
  message: string
}

export const useLoadingOverlay = (): UseLoadingOverlayReturn => {
  const [state, setState] = useState<LoadingState>({
    isLoading: false,
    message: 'Please wait'
  })

  const startLoading = useCallback((msg: string = 'Please wait') => {
    setState({ isLoading: true, message: msg })
  }, [])

  const stopLoading = useCallback(() => {
    setState(prev => ({ ...prev, isLoading: false }))
  }, [])

  const updateMessage = useCallback((msg: string) => {
    setState(prev => ({ ...prev, message: msg }))
  }, [])

  return {
    isLoading: state.isLoading,
    message: state.message,
    startLoading,
    stopLoading,
    setMessage: updateMessage
  }
}
