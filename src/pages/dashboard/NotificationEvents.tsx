import React, { useState, useEffect } from 'react'
import { Bell, CheckCircle, AlertCircle, Loader, ChevronDown } from 'lucide-react'
import toast from 'react-hot-toast'
import { apiClient } from '../../services/apiClient'
import { API_ENDPOINTS } from '../../config/apiConfig'

interface NotificationEvent {
  id: number
  event: string
  status: number
}

interface NotificationResponse {
  responseCode: string
  responseMessage: string
  data: NotificationEvent[]
}

interface SaveNotificationRequest {
  userId: number
  requestTimestamp: string
  data: NotificationEvent[]
}

const NotificationEvents: React.FC = () => {
  const [events, setEvents] = useState<NotificationEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)

  // Get logged-in user ID from localStorage
  const getLoggedInUserId = (): number | null => {
    const userData = localStorage.getItem('userData')
    if (userData) {
      const user = JSON.parse(userData)
      return user.userId || user.id || null
    }
    return null
  }

  // Fetch notification events on component mount
  useEffect(() => {
    const userId = getLoggedInUserId()
    if (userId) {
      fetchNotificationEvents(userId)
    } else {
      setIsLoading(false)
      toast.error('User not found. Please login again.')
    }
  }, [])

  const fetchNotificationEvents = async (uid: number) => {
    setIsLoading(true)
    setHasChanges(false)
    try {
      console.log('Fetching notification events for user:', uid)
      const response = await apiClient.post<any>(
        API_ENDPOINTS.SETTINGS.GET_NOTIFICATION_EVENTS,
        {
          userId: uid,
          requestTimestamp: Date.now().toString()
        }
      )

      console.log('Response received:', response)
      
      // The axios interceptor unwraps the response, so response.data IS the events array
      const eventsData = Array.isArray(response.data) ? response.data : response.data?.data

      console.log('Events data:', eventsData)

      if (eventsData && Array.isArray(eventsData) && eventsData.length > 0) {
        console.log('Setting events:', eventsData)
        setEvents(eventsData)
        // toast.success(`Loaded ${eventsData.length} notification events`)
      } else {
        console.warn('No events found in response')
        setEvents([])
        toast.error('No notification events available')
      }
    } catch (error) {
      console.error('Error fetching notification events:', error)
      toast.error('Failed to fetch notification events')
    } finally {
      setIsLoading(false)
    }
  }

  const handleEventToggle = (eventId: number) => {
    setEvents(events.map(e => 
      e.id === eventId ? { ...e, status: e.status === 1 ? 0 : 1 } : e
    ))
    setHasChanges(true)
  }

  const handleSave = async () => {
    const userId = getLoggedInUserId()
    if (!userId) {
      toast.error('User not found. Please login again.')
      return
    }

    setIsSaving(true)
    try {
      console.log('Saving notification events...', { userId, events })
      const response = await apiClient.post(
        API_ENDPOINTS.SETTINGS.SAVE_NOTIFICATION_EVENTS,
        {
          userId: userId,
          requestTimestamp: Date.now().toString(),
          data: events
        } as SaveNotificationRequest
      )

      console.log('Save response:', response)
      console.log('Response.data:', response.data)

      // The axios interceptor unwraps the response, so we might get different structures
      // Check if response.data has responseCode (full response) or if response itself is the data
      const responseCode = response.data?.responseCode || response?.responseCode
      
      console.log('Response code:', responseCode)

      if (responseCode === '0') {
        toast.success('Notification events updated successfully!')
        setHasChanges(false)
      } else {
        toast.error(response.data?.responseMessage || 'Failed to save notification events')
      }
    } catch (error) {
      console.error('Error saving notification events:', error)
      toast.error('Failed to save notification events')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-3 md:p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-indigo-600 rounded-lg flex items-center justify-center shadow">
              <Bell className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Notification Events</h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">Configure your notification preferences</p>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <Loader className="w-10 h-10 text-blue-500 animate-spin mx-auto mb-3" />
              <p className="text-slate-600 dark:text-slate-400 text-sm">Loading notification events...</p>
            </div>
          </div>
        )}

        {/* Events Section */}
        {!isLoading && events.length > 0 && (
          <>
            {/* Summary Card */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg border border-blue-200/50 dark:border-blue-800/50 p-3 mb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Total Events</p>
                  <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{events.length}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-600 dark:text-slate-400">Enabled</p>
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">{events.filter(e => e.status === 1).length}</p>
                </div>
              </div>
            </div>

            {/* Events Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
              {events.map((event) => (
                <div
                  key={event.id}
                  className={`group relative bg-white dark:bg-slate-800 rounded-lg shadow border transition-all duration-300 ${
                    event.status === 1
                      ? 'border-green-300 dark:border-green-700/50 bg-gradient-to-br from-white to-green-50 dark:from-slate-800 dark:to-green-900/20'
                      : 'border-slate-200 dark:border-slate-700'
                  } hover:shadow-md`}
                >
                  <div className="p-3 flex flex-col h-full">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      {/* Status Indicator */}
                      <div
                        className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center transition-all duration-300 ${
                          event.status === 1
                            ? 'bg-gradient-to-br from-green-400 to-emerald-500'
                            : 'bg-gradient-to-br from-slate-300 to-slate-400 dark:from-slate-700 dark:to-slate-600'
                        }`}
                      >
                        {event.status === 1 ? (
                          <CheckCircle className="w-5 h-5 text-white" />
                        ) : (
                          <AlertCircle className="w-5 h-5 text-white" />
                        )}
                      </div>

                      {/* Toggle Switch */}
                      <label className="flex items-center cursor-pointer flex-shrink-0">
                        <input
                          type="checkbox"
                          checked={event.status === 1}
                          onChange={() => handleEventToggle(event.id)}
                          className="sr-only"
                        />
                        <div
                          className={`relative w-11 h-6 bg-slate-300 rounded-full transition-colors duration-300 ${
                            event.status === 1 ? 'bg-green-500' : 'bg-slate-400'
                          }`}
                        >
                          <div
                            className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-300 ${
                              event.status === 1 ? 'translate-x-5' : ''
                            }`}
                          />
                        </div>
                      </label>
                    </div>

                    {/* Event Details */}
                    <div className="flex-1">
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white leading-tight">{event.event}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
                        <span className={`font-semibold ${
                          event.status === 1 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                        }`}>
                          {event.status === 1 ? '🟢 Enabled' : '🔴 Disabled'}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer Actions */}
            <div className="sticky bottom-0 left-0 right-0 bg-gradient-to-t from-white to-white/95 dark:from-slate-800 dark:to-slate-800/95 border-t border-slate-300 dark:border-slate-600 shadow-lg pt-4 pb-4 mt-6 px-3 md:px-4 rounded-t-lg">
              <button
                onClick={handleSave}
                disabled={!hasChanges || isSaving}
                className={`w-full py-3 px-4 rounded-lg font-semibold text-base transition-all duration-300 flex items-center justify-center gap-2 transform ${
                  hasChanges && !isSaving
                    ? 'bg-gradient-to-r from-green-500 via-emerald-500 to-teal-600 hover:from-green-600 hover:via-emerald-600 hover:to-teal-700 text-white cursor-pointer shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-500 cursor-not-allowed opacity-60'
                }`}
              >
                {isSaving ? (
                  <>
                    <Loader className="w-5 h-5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : hasChanges ? (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    <span>Save</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    <span>No Changes</span>
                  </>
                )}
              </button>
            </div>

            {/* Change Indicator */}
            {hasChanges && (
              <div className="mt-3 p-3 bg-amber-50 dark:bg-amber-900/30 border-l-4 border-amber-500 rounded-lg">
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  <span className="font-bold">⚠️ Unsaved Changes</span> - Click "Save" to apply
                </p>
              </div>
            )}
          </>
        )}

        {/* Empty State */}
        {!isLoading && events.length === 0 && (
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow border border-slate-200 dark:border-slate-700 p-8 text-center">
            <Bell className="w-12 h-12 text-slate-400 dark:text-slate-500 mx-auto mb-3" />
            <p className="text-slate-600 dark:text-slate-400 text-base">
              No notification events found
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default NotificationEvents
