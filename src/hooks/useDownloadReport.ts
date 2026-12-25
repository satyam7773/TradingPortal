import { useCallback } from 'react';
import { authFetchPost } from '../utils/authFetch';
import { downloadFile } from '../utils/downloadFile';
import toast from 'react-hot-toast';

interface DownloadPayload {
  userId: number;
  requestTimestamp: string;
  data: Record<string, any>;
}

interface UseDownloadReportOptions {
  apiEndpoint: string;
  filename?: string;
  onBeforeDownload?: () => void;
  onAfterDownload?: () => void;
  allowLocationSelect?: boolean;
}

/**
 * Custom Hook for Downloading Reports (PDF/Excel)
 * 
 * Handles:
 * - API call to download endpoint
 * - Base64 decoding of binary data
 * - File creation and download with optional location selection
 * - Error handling and toast notifications
 * 
 * Usage Example:
 * ```
 * const downloadReportLogic = useDownloadReport({
 *   apiEndpoint: 'https://api-staging.rivoplus.live/reports/positions/download',
 *   filename: 'positions',
 *   allowLocationSelect: true,
 *   onBeforeDownload: () => console.log('Starting download...'),
 *   onAfterDownload: () => console.log('Download complete!')
 * });
 * 
 * const handleDownload = async (format: 'pdf' | 'excel') => {
 *   await downloadReportLogic.download(format, {
 *     userId: loggedInUserId,
 *     requestTimestamp: Date.now().toString(),
 *     data: {
 *       userId: targetUserId,
 *       exchange: selectedExchange,
 *       tradeSymbol: selectedSymbol
 *     }
 *   });
 * };
 * ```
 */
export const useDownloadReport = (options: UseDownloadReportOptions) => {
  const {
    apiEndpoint,
    filename = 'report',
    onBeforeDownload,
    onAfterDownload,
    allowLocationSelect = true
  } = options;

  const download = useCallback(async (
    format: 'pdf' | 'excel',
    payload: DownloadPayload,
    queryParams?: Record<string, string | boolean>
  ) => {
    try {
      onBeforeDownload?.();

      // Build URL with optional query parameters
      let url = apiEndpoint;
      const params = new URLSearchParams();
      if (queryParams) {
        Object.entries(queryParams).forEach(([key, value]) => {
          params.append(key, String(value));
        });
      }
      if (params.toString()) {
        url += (url.includes('?') ? '&' : '?') + params.toString();
      }

      const response = await authFetchPost(url, payload);
      const result = await response.json();

      if (result?.responseCode === '0' && result?.data) {
        // Use new downloadFile utility with location selection support
        const dateStr = new Date().toISOString().split('T')[0];
        const success = await downloadFile({
          filename: `${filename}_${dateStr}`,
          format,
          base64Data: result.data,
          allowLocationSelect
        });

        if (success) {
          onAfterDownload?.();
        }
      } else {
        const errorMsg = result?.responseMessage || `Failed to download ${format.toUpperCase()}`;
        toast.error(errorMsg);
      }
    } catch (error: any) {
      console.error(`Download error (${format}):`, error);
      toast.error(`Error downloading ${format.toUpperCase()} report`);
    }
  }, [apiEndpoint, filename, onBeforeDownload, onAfterDownload, allowLocationSelect]);

  return { download };
};
