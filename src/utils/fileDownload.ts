import toast from 'react-hot-toast'

interface DownloadOptions {
  blob: Blob
  filename: string
  suggestedName?: string
  mimeType?: string
}

/**
 * Download file with user-selected save location
 * Uses File System Access API (modern browsers)
 * Falls back to default download if API unavailable
 */
export const downloadFileWithLocation = async (options: DownloadOptions): Promise<void> => {
  const { blob, filename, suggestedName = filename } = options

  try {
    // Check if File System Access API is supported
    if ('showSaveFilePicker' in window) {
      try {
        const extension = filename.split('.').pop() || 'bin'
        
        // Determine MIME type based on extension
        let mimeType = blob.type
        if (!mimeType) {
          if (extension === 'pdf') mimeType = 'application/pdf'
          else if (extension === 'xlsx') mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          else if (extension === 'xls') mimeType = 'application/vnd.ms-excel'
        }

        // Show "Save As" dialog
        const fileHandle = await (window as any).showSaveFilePicker({
          suggestedName,
          types: [
            {
              description: extension.toUpperCase() + ' File',
              accept: { [mimeType]: ['.' + extension] }
            }
          ]
        })

        // Write blob to selected location
        const writable = await fileHandle.createWritable()
        await writable.write(blob)
        await writable.close()

        toast.success(`File saved successfully: ${suggestedName}`)
      } catch (error: any) {
        // User cancelled the save dialog
        if (error.name === 'AbortError') {
          return
        }
        // Fall back to default download if API fails
        defaultDownload(blob, filename)
        toast.success('Downloaded to default location')
      }
    } else {
      // Fallback for browsers without File System Access API
      defaultDownload(blob, filename)
      toast.success('Downloaded to default location')
    }
  } catch (error) {
    console.error('Download error:', error)
    // Try fallback method
    defaultDownload(blob, filename)
    toast.error('Failed to save with custom location, using default')
  }
}

/**
 * Default download method (uses browser's default download location)
 */
const defaultDownload = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Download file with preview option (PDF only)
 */
export const downloadOrPreviewFile = async (
  blob: Blob,
  filename: string,
  options?: { preview?: boolean; useCustomLocation?: boolean }
): Promise<void> => {
  const { preview = false, useCustomLocation = true } = options || {}

  if (preview && blob.type === 'application/pdf') {
    // Open in new tab for preview
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank')
    toast.success('Opening preview...')
    return
  }

  // Download with or without custom location
  if (useCustomLocation) {
    await downloadFileWithLocation({ blob, filename })
  } else {
    defaultDownload(blob, filename)
    toast.success('Downloaded to default location')
  }
}
