import toast from 'react-hot-toast'

interface DownloadOptions {
  filename: string
  format: 'pdf' | 'excel'
  base64Data: string
  allowLocationSelect?: boolean
}

/**
 * Download file utility with optional file location selection
 * Uses File System Access API (Chrome, Edge, Brave)
 * Falls back to standard download for unsupported browsers
 * 
 * @param options - Download configuration
 * @returns Promise<boolean> - true if download successful, false if cancelled or failed
 */
export const downloadFile = async (options: DownloadOptions): Promise<boolean> => {
  const { filename, format, base64Data, allowLocationSelect = true } = options

  try {
    // Decode base64 to binary
    const binaryString = atob(base64Data)
    const bytes = new Uint8Array(binaryString.length)
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i)
    }

    const mimeType = format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    const fileExtension = format === 'pdf' ? 'pdf' : 'xlsx'
    const fullFilename = `${filename}.${fileExtension}`

    const blob = new Blob([bytes], { type: mimeType })

    // Try File System Access API first (better UX with location selection)
    if (allowLocationSelect && 'showSaveFilePicker' in window) {
      try {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: fullFilename,
          types: [
            {
              description: format === 'pdf' ? 'PDF Files' : 'Excel Files',
              accept: {
                [mimeType]: [`.${fileExtension}`]
              }
            }
          ]
        })

        // Write file to selected location
        const writable = await handle.createWritable()
        await writable.write(blob)
        await writable.close()

        toast.success(`${format.toUpperCase()} downloaded successfully`)
        return true
      } catch (error: any) {
        // User cancelled the save dialog
        if (error.name === 'AbortError') {
          return false
        }
        // Fall through to standard download if there's an error
        console.warn('File System Access API error:', error)
      }
    }

    // Fallback: Standard download (browser default location)
    const downloadUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = fullFilename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(downloadUrl)

    toast.success(`${format.toUpperCase()} downloaded successfully`)
    return true
  } catch (error: any) {
    console.error('Download error:', error)
    toast.error(`Failed to download ${format.toUpperCase()} file`)
    return false
  }
}

/**
 * Check if browser supports File System Access API
 */
export const supportsFileSystemAccess = (): boolean => {
  return 'showSaveFilePicker' in window
}
