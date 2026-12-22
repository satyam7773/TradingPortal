import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { BarChart3, ChevronLeft, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown, Download, Eye } from 'lucide-react';
import FilterLayout from '../../components/FilterLayout';
import toast from 'react-hot-toast';
import userManagementService from '../../services/userManagementService';
import { authFetchPost } from '../../utils/authFetch';
import { API_ENDPOINTS } from '../../config/apiConfig';
import SearchableSelect from '../../components/ui/SearchableSelect';
import UserDetailsModal from '../user-management/UserDetailsModal';
import UserScriptPnlDetailModal from '../../components/modals/UserScriptPnlDetailModal';
import TradesModal from '../../components/modals/TradesModal';
import { useSorting } from '../../hooks/useSorting';
import { useDownloadReport } from '../../hooks/useDownloadReport';

interface UserWisePnlData {
  username: string;
  userId: number;
  parentUsername: string;
  parentUserId: number;
  pnl: number;
  brk: number;
  total: number;
  mtm: number;
  netPnl: number;
  marginUsed: number;
  trades: number;
}

interface UserData {
  id: string;
  username: string;
  name: string;
  isActive: boolean;
}

interface UserWisePnlSummaryProps {
  scriptToken?: number;
  scriptDescription?: string;
  isModal?: boolean;
  onClose?: () => void;
  fromDate?: string;
  toDate?: string;
  exchange?: string;
  username?: string;
  userId?: number;
  symbolToken?: number;
}

const getMondayOfCurrentWeek = () => {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - (day === 0 ? 6 : day - 1);
  d.setDate(diff);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const dayOfMonth = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${dayOfMonth}`;
};

let lastClickTime = 0;
let lastProcessedId: number | null = null;

const UserWisePnlSummary: React.FC<UserWisePnlSummaryProps> = ({ 
  scriptToken, 
  scriptDescription, 
  isModal = false, 
  onClose,
  fromDate: propFromDate,
  toDate: propToDate,
  exchange: propExchange,
  username: propUsername,
  userId: propUserId,
  symbolToken: propSymbolToken
}) => {

  
  const today = new Date().toLocaleDateString('en-CA');
  const monday = getMondayOfCurrentWeek();

  const [filters, setFilters] = useState({
    fromDate: propFromDate || monday,
    toDate: propToDate || today,
    selectedUserId: propUserId || 0,
    exchange: propExchange || 'All Exchanges',
    selectedSymbol: propSymbolToken ? String(propSymbolToken) : 0
  });

  // Sync props to filters when in modal mode - THIS IS CRITICAL
  useEffect(() => {
    if (!isModal) return;
    
    setFilters(prev => ({
      ...prev,
      exchange: propExchange || prev.exchange,
      selectedSymbol: propSymbolToken ? String(propSymbolToken) : prev.selectedSymbol
    }));
  }, [propExchange, propSymbolToken, isModal]);

  const [pnlData, setPnlData] = useState<UserWisePnlData[]>([]);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalRecords, setTotalRecords] = useState(0);
  const [users, setUsers] = useState<any[]>([]);
  const [exchanges, setExchanges] = useState<any[]>([]);
  const [symbols, setSymbols] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [selectedUserForScripts, setSelectedUserForScripts] = useState<{ userId: number; username: string } | null>(null);
  const [summary, setSummary] = useState({
    totalPnl: 0,
    totalBrk: 0,
    totalPnlBrk: 0,
    totalMtm: 0,
    totalNetPnl: 0
  });
  const pageSize = 100;
  const [isDownloading, setIsDownloading] = useState(false);

  // Download report hook
  const downloadReport = useDownloadReport({
    apiEndpoint: API_ENDPOINTS.REPORTS.USER_WISE_PNL_SUMMARY_DOWNLOAD,
    filename: 'UserWisePnlSummary'
  });

  // Refs for auto-load tracking
  const metadataLoadedRef = React.useRef(false);
  const autoLoadTriggeredRef = React.useRef(false);

  // Sorting hook
  const { sortColumn, sortDirection, handleSort, sortedData: sortedPnlData, getSortIcon } = useSorting({ data: pnlData });

  // Get logged in user ID
  const userDataStr = localStorage.getItem('userData');
  const userData = userDataStr ? JSON.parse(userDataStr) : null;
  const loggedInUserId = userData?.userId;

  const userOptions = useMemo(() => [
    ...users.map(u => ({ id: u.userId, name: u.userName }))
  ], [users]);

  const symbolOptions = useMemo(() => [
    ...symbols.map(s => ({ id: String(s.token), name: s.tradeSymbol || s }))
  ], [symbols]);

  // Fetch userwise PnL summary data
  const handleFetchPnlSummary = async (currentFilters?: typeof filters) => {
    if (!loggedInUserId) {
      toast.error('User not logged in');
      return;
    }

    setLoading(true);
    setCurrentPage(0);
    try {
      const filtersToUse = currentFilters || filters;
      const targetUserId = propUserId || filtersToUse.selectedUserId || loggedInUserId;

      // In modal mode, use propExchange and propSymbolToken directly
      const payloadExchange = isModal && propExchange ? propExchange : filtersToUse.exchange;
      const payloadToken = isModal && propSymbolToken ? propSymbolToken : (filtersToUse.selectedSymbol ? parseInt(String(filtersToUse.selectedSymbol), 10) : (scriptToken || null));

      const payload: any = {
        userId: targetUserId,
        requestTimestamp: '',
        data: {
          userId: targetUserId,
          from: filtersToUse.fromDate,
          to: filtersToUse.toDate,
          exchange: payloadExchange,
          token: payloadToken
        }
      };

      const response = await authFetchPost(API_ENDPOINTS.REPORTS.USER_WISE_PNL_SUMMARY, payload);
      const result = await response.json();

      if (result?.responseCode === '0' && result.data?.userWisePnlSummaryData) {
        const pnlList = Array.isArray(result.data.userWisePnlSummaryData) ? result.data.userWisePnlSummaryData : [];
        console.log('✅ [UserWisePnlSummary] API Success, records:', pnlList.length, pnlList);
        setPnlData(pnlList);
        const totalSize = pnlList.length;
        setTotalRecords(totalSize);
        setTotalPages(Math.ceil(totalSize / pageSize));
        
        // Set summary data
        setSummary({
          totalPnl: result.data.totalPnl || 0,
          totalBrk: result.data.totalBrk || 0,
          totalPnlBrk: result.data.totalPnlBrk || 0,
          totalMtm: result.data.totalMtm || 0,
          totalNetPnl: result.data.totalNetPnl || 0
        });
      } else {
        console.log('❌ [UserWisePnlSummary] API Error:', result?.responseCode, result?.responseMessage);
        setPnlData([]);
        if (result?.responseMessage) toast.error(result.responseMessage);
      }
    } catch (error) {
      console.error('❌ [UserWisePnlSummary] Exception:', error);
      toast.error('Error fetching P&L summary');
      setPnlData([]);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 0 && newPage < totalPages) {
      setCurrentPage(newPage);
    }
  };

  // Load initial metadata
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setInitialLoading(true);

        // Fetch users - use passed userId if in modal, otherwise use logged-in user
        const userIdForFetch = propUserId || loggedInUserId;
        const usersResponse = await userManagementService.fetchOwnUsers(userIdForFetch);
        if (usersResponse?.responseCode === '0' && Array.isArray(usersResponse.data)) {
          setUsers(usersResponse.data);
        }

        // Fetch exchanges
        const exchangesResponse = await userManagementService.fetchExchanges();
        if (Array.isArray(exchangesResponse) && exchangesResponse.length > 0) {
          setExchanges(exchangesResponse);
          
          // Only set default exchange if NOT in modal mode (preserve propExchange if provided)
          if (!isModal || !propExchange) {
            const defaultExchange = exchangesResponse[0].name;
            setFilters(prev => ({ ...prev, exchange: defaultExchange }));
          }

          // Fetch symbols for the default exchange
          const symbolsResponse = await userManagementService.fetchSymbols(isModal && propExchange ? propExchange : exchangesResponse[0].name);
          if (symbolsResponse?.responseCode === '0' && Array.isArray(symbolsResponse.data)) {
            setSymbols(symbolsResponse.data);
          }
        }
      } catch (error) {
        toast.error('Failed to load metadata');
      } finally {
        setInitialLoading(false);
        metadataLoadedRef.current = true;
      }
    };

    loadInitialData();
  }, [propUserId, loggedInUserId]);

  // Auto-load data
  useEffect(() => {
    if (autoLoadTriggeredRef.current) return;
    if (!metadataLoadedRef.current) return;

    autoLoadTriggeredRef.current = true;

    const timer = setTimeout(() => {
      handleFetchPnlSummary();
    }, 300);

    return () => clearTimeout(timer);
  }, [metadataLoadedRef.current]);

  // Fetch symbols when exchange changes (matching pattern from other pages)
  const fetchSymbolsForExchange = async (exchangeName: string) => {
    if (!exchangeName) {
      setSymbols([]);
      return;
    }
    try {
      const response = await userManagementService.fetchSymbols(exchangeName);
      if (response?.responseCode === '0' && Array.isArray(response.data)) {
        setSymbols(response.data);
      }
    } catch (e) {
      console.error('Failed to fetch symbols for exchange:', e);
    }
  };

  useEffect(() => {
    fetchSymbolsForExchange(filters.exchange);
  }, [filters.exchange]);

  // When scriptToken changes in modal mode, fetch data
  useEffect(() => {
    if (!isModal || !scriptToken) return;
    if (!metadataLoadedRef.current) return;

    console.log('Modal scriptToken changed, fetching data:', { scriptToken, isModal });
    const timer = setTimeout(() => {
      handleFetchPnlSummary();
    }, 100);

    return () => clearTimeout(timer);
  }, [scriptToken, isModal]);

  // When symbolToken comes in modal mode, update filter and fetch with that token + exchange
  useEffect(() => {
    if (!isModal || !propSymbolToken) return;
    if (!metadataLoadedRef.current) return;

    console.log('🎯 [UserWisePnlSummary] useEffect triggered for propSymbolToken:', { propSymbolToken, propExchange, isModal });
    
    // Update both selectedSymbol and exchange filters
    const updatedFilters = { 
      ...filters, 
      selectedSymbol: propSymbolToken,
      exchange: propExchange || filters.exchange
    };
    console.log('🎯 [UserWisePnlSummary] Updated filters:', updatedFilters);
    setFilters(updatedFilters);
    
    // Fetch with the updated filters
    const timer = setTimeout(() => {
      console.log('🎯 [UserWisePnlSummary] Calling handleFetchPnlSummary with:', updatedFilters);
      handleFetchPnlSummary(updatedFilters);
    }, 100);

    return () => clearTimeout(timer);
  }, [propSymbolToken, propExchange, isModal]);

  const handleFilterChange = (field: string, value: any) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  const handleClearFilters = () => {
    setFilters({
      fromDate: monday,
      toDate: today,
      selectedUserId: 0,
      exchange: exchanges.length > 0 ? exchanges[0].name : 'All Exchanges',
      selectedSymbol: 0
    });
    setPnlData([]);
  };

  const handleDownloadReport = async (format: 'pdf' | 'excel') => {
    if (pnlData.length === 0) {
      toast.error('No user-wise P&L data to download');
      return;
    }
    try {
      setIsDownloading(true);
      const targetUserId = filters.selectedUserId || loggedInUserId;
      await downloadReport.download(format, {
        userId: loggedInUserId,
        requestTimestamp: Date.now().toString(),
        data: {
          userId: targetUserId,
          from: filters.fromDate,
          to: filters.toDate,
          exchange: filters.exchange,
          token: filters.selectedSymbol || scriptToken || null
        }
      }, { [format]: true });
    } catch (error) {
      console.error('Download error:', error);
    } finally {
      setIsDownloading(false);
    }
  };

  // Get paginated data
  const paginatedData = useMemo(() => {
    const startIndex = currentPage * pageSize;
    return sortedPnlData.slice(startIndex, startIndex + pageSize);
  }, [sortedPnlData, currentPage]);

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(2) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(2) + 'K';
    return num.toFixed(2);
  };

  const getAmountColor = (amount: number) => {
    if (amount > 0) return 'text-emerald-600 dark:text-emerald-400 font-semibold';
    if (amount < 0) return 'text-red-600 dark:text-red-400 font-semibold';
    return 'text-gray-600 dark:text-gray-400';
  };

  const getSummaryColor = (value: number) => {
    if (value > 0) return 'text-green-600 dark:text-green-400';
    if (value < 0) return 'text-red-600 dark:text-red-400';
    return 'text-slate-600 dark:text-slate-400';
  };

  const formatCurrency = (val: number) => {
    const formatted = val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (formatted.startsWith('-')) {
      return '-₹' + formatted.slice(1);
    }
    return '₹' + formatted;
  };

  // Handle opening user details modal
  const handleOpenUserDetails = (e: React.MouseEvent, username: string, userId: number) => {
    e.preventDefault();
    e.stopPropagation();

    const currentTime = Date.now();

    if (!userId || userId === 0 || (lastProcessedId === userId && currentTime - lastClickTime < 800)) {
      return;
    }

    lastClickTime = currentTime;
    lastProcessedId = userId;

    const placeholderUser: UserData = {
      id: userId.toString(),
      username: username,
      name: username,
      isActive: true
    };

    setSelectedUser(placeholderUser);
  };

  if (initialLoading) {
    return (
      <div className={`flex items-center justify-center ${isModal ? 'h-full' : 'h-screen'}`}>
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-brand-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-text-secondary">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className={`${isModal ? 'h-full' : 'h-[calc(100vh-180px)]'} flex flex-col overflow-hidden bg-gradient-to-br from-slate-100 via-blue-50 to-slate-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 ${!isModal ? 'p-4' : 'p-3'}`}>
      <div className="flex flex-col h-full max-w-[1800px] mx-auto w-full">
        <FilterLayout
          filterWidthClass={`${isModal ? 'lg:w-[20%]' : 'lg:w-[16%]'}`}
          header={(
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-gradient-to-r from-orange-500 to-red-600 rounded-full flex items-center justify-center shadow-lg">
                  <BarChart3 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold bg-gradient-to-r from-slate-800 to-slate-600 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
                    {scriptDescription ? `${scriptDescription} - User P&L` : 'Userwise P&L Summary'}
                  </h1>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{pnlData.length} records found</p>
                </div>
              </div>
              {isModal && onClose && (
                <button
                  onClick={onClose}
                  className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          )}
          filters={
            <div className="space-y-4 p-4">
              {/* Date Range Filter */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">From</label>
                <input
                  type="date"
                  value={filters.fromDate}
                  onChange={(e) => handleFilterChange('fromDate', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">To</label>
                <input
                  type="date"
                  value={filters.toDate}
                  onChange={(e) => handleFilterChange('toDate', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              {/* Username Filter */}
              <div className="space-y-2">
                <SearchableSelect
                  label="Username"
                  items={userOptions}
                  selectedId={filters.selectedUserId}
                  onSelect={(value) => handleFilterChange('selectedUserId', value)}
                  placeholder="Search user..."
                />
              </div>

              {/* Exchange Filter */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Exchange</label>
                <select
                  value={filters.exchange}
                  onChange={(e) => handleFilterChange('exchange', e.target.value)}
                  className="w-full px-3 py-2 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm text-slate-700 dark:text-slate-300"
                >
                  {exchanges.map(ex => (
                    <option key={ex.name} value={ex.name}>{ex.name}</option>
                  ))}
                </select>
              </div>

              {/* Symbol Filter */}
              <SearchableSelect
                label="Symbol"
                items={symbolOptions}
                selectedId={filters.selectedSymbol}
                onSelect={(value) => handleFilterChange('selectedSymbol', value)}
                placeholder="Search symbol..."
              />

              {/* Action Buttons */}
              <div className="border-t border-gray-200 dark:border-slate-600 pt-4 mt-4 flex gap-2">
                <button
                  onClick={() => handleFetchPnlSummary()}
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white rounded-lg transition-all duration-200 text-sm font-semibold"
                >
                  {loading ? 'Loading...' : 'View'}
                </button>
                <button
                  onClick={handleClearFilters}
                  className="flex-1 px-4 py-2 bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-slate-600 transition-all duration-200 text-sm font-semibold"
                >
                  Clear
                </button>
              </div>

              {pnlData.length > 0 && (
                <div className="pt-3 border-t border-gray-200 dark:border-slate-600">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">Download</div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleDownloadReport('pdf')}
                      disabled={isDownloading}
                      className="flex-1 px-3 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg transition-all duration-200 text-sm font-semibold flex items-center justify-center gap-1"
                    >
                      <Download className="w-3 h-3" /> PDF
                    </button>
                    <button
                      onClick={() => handleDownloadReport('excel')}
                      disabled={isDownloading}
                      className="flex-1 px-3 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-lg transition-all duration-200 text-sm font-semibold flex items-center justify-center gap-1"
                    >
                      <Download className="w-3 h-3" /> Excel
                    </button>
                  </div>
                </div>
              )}
            </div>
          }
        >
          {/* Main Content */}
          <div className="flex-1 flex flex-col overflow-hidden">
          
          {/* Summary Cards */}
          <div className="flex-shrink-0 px-4 py-2 border-b border-slate-200/50 dark:border-slate-700/50 bg-white/50 dark:bg-slate-800/30">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-1.5">
              {/* Total PnL */}
              <div className="bg-slate-50 dark:bg-slate-700/40 rounded-lg p-1.5 border border-slate-200/50 dark:border-slate-600/50">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Total PnL</div>
                <div className={`text-sm font-extrabold mt-0.5 ${getSummaryColor(summary.totalPnl)}`}>
                  {formatCurrency(summary.totalPnl)}
                </div>
              </div>

              {/* Total Brk */}
              <div className="bg-slate-50 dark:bg-slate-700/40 rounded-lg p-1.5 border border-slate-200/50 dark:border-slate-600/50">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Total Brk</div>
                <div className={`text-sm font-extrabold mt-0.5 ${getSummaryColor(summary.totalBrk)}`}>
                  {formatCurrency(summary.totalBrk)}
                </div>
              </div>

              {/* Total PnL+Brk */}
              <div className="bg-slate-50 dark:bg-slate-700/40 rounded-lg p-1.5 border border-slate-200/50 dark:border-slate-600/50">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Total PnL+Brk</div>
                <div className={`text-sm font-extrabold mt-0.5 ${getSummaryColor(summary.totalPnlBrk)}`}>
                  {formatCurrency(summary.totalPnlBrk)}
                </div>
              </div>

              {/* Total M2M */}
              <div className="bg-slate-50 dark:bg-slate-700/40 rounded-lg p-1.5 border border-slate-200/50 dark:border-slate-600/50">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Total M2M</div>
                <div className={`text-sm font-extrabold mt-0.5 ${getSummaryColor(summary.totalMtm)}`}>
                  {formatCurrency(summary.totalMtm)}
                </div>
              </div>

              {/* Total Net PnL */}
              <div className="bg-slate-50 dark:bg-slate-700/40 rounded-lg p-1.5 border border-slate-200/50 dark:border-slate-600/50">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Total Net PnL</div>
                <div className={`text-sm font-extrabold mt-0.5 ${getSummaryColor(summary.totalNetPnl)}`}>
                  {formatCurrency(summary.totalNetPnl)}
                </div>
              </div>
            </div>
          </div>
          
          {/* Table */}
          <div className="flex-1 overflow-y-auto rounded-lg border border-border-primary shadow-lg bg-surface-primary dark:bg-slate-800">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700 dark:from-slate-700 dark:via-slate-700 dark:to-slate-800 text-white">
                <tr>
                  <th className="px-2 py-3 text-center font-semibold w-10">
                    <div className="flex items-center justify-center">View</div>
                  </th>
                  <th className="px-4 py-3 text-left font-semibold cursor-pointer hover:bg-blue-600 transition" onClick={() => handleSort('username')}>
                    <div className="flex items-center gap-2">Username {getSortIcon('username')}</div>
                  </th>
                  <th className="px-4 py-3 text-left font-semibold cursor-pointer hover:bg-blue-600 transition" onClick={() => handleSort('parentUsername')}>
                    <div className="flex items-center gap-2">Parent User {getSortIcon('parentUsername')}</div>
                  </th>
                  <th className="px-4 py-3 text-right font-semibold cursor-pointer hover:bg-blue-600 transition" onClick={() => handleSort('pnl')}>
                    <div className="flex items-center justify-end gap-2">Profit & Loss {getSortIcon('pnl')}</div>
                  </th>
                  <th className="px-4 py-3 text-right font-semibold cursor-pointer hover:bg-blue-600 transition" onClick={() => handleSort('brk')}>
                    <div className="flex items-center justify-end gap-2">Brk {getSortIcon('brk')}</div>
                  </th>
                  <th className="px-4 py-3 text-right font-semibold cursor-pointer hover:bg-blue-600 transition" onClick={() => handleSort('total')}>
                    <div className="flex items-center justify-end gap-2">Total {getSortIcon('total')}</div>
                  </th>
                  <th className="px-4 py-3 text-right font-semibold cursor-pointer hover:bg-blue-600 transition" onClick={() => handleSort('mtm')}>
                    <div className="flex items-center justify-end gap-2">M2MPL {getSortIcon('mtm')}</div>
                  </th>
                  <th className="px-4 py-3 text-right font-semibold cursor-pointer hover:bg-blue-600 transition" onClick={() => handleSort('netPnl')}>
                    <div className="flex items-center justify-end gap-2">NetPL {getSortIcon('netPnl')}</div>
                  </th>
                  <th className="px-4 py-3 text-right font-semibold cursor-pointer hover:bg-blue-600 transition" onClick={() => handleSort('marginUsed')}>
                    <div className="flex items-center justify-end gap-2">Margin {getSortIcon('marginUsed')}</div>
                  </th>
                  <th className="px-4 py-3 text-right font-semibold cursor-pointer hover:bg-blue-600 transition" onClick={() => handleSort('trades')}>
                    <div className="flex items-center justify-end gap-2">Trades {getSortIcon('trades')}</div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={10} className="text-center py-8">
                      <div className="inline-block">
                        <div className="w-8 h-8 border-4 border-brand-primary border-t-transparent rounded-full animate-spin"></div>
                      </div>
                    </td>
                  </tr>
                ) : paginatedData.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center py-8 text-text-secondary">
                      No data available
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((row, idx) => (
                    <tr key={idx} className="border-b border-border-primary hover:bg-blue-50 dark:hover:bg-slate-700/50 transition">
                      <td className="px-2 py-3 text-center">
                        <button
                          onClick={() => setSelectedUserForScripts({ userId: row.userId, username: row.username })}
                          className="inline-flex items-center justify-center p-1 hover:bg-blue-100 dark:hover:bg-slate-600 rounded transition"
                          title="View Scripts"
                        >
                          <Eye className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        </button>
                      </td>
                      <td className="px-4 py-3 font-semibold text-text-primary truncate cursor-pointer hover:underline" onClick={(e) => handleOpenUserDetails(e, row.username, row.userId)}>{row.username}</td>
                      <td className="px-4 py-3 text-text-secondary truncate cursor-pointer hover:underline" onClick={(e) => handleOpenUserDetails(e, row.parentUsername, row.parentUserId)}>{row.parentUsername}</td>
                      <td className={`px-4 py-3 text-right ${getAmountColor(row.pnl)}`}>{formatCurrency(row.pnl)}</td>
                      <td className={`px-4 py-3 text-right ${getAmountColor(row.brk)}`}>{formatCurrency(row.brk)}</td>
                      <td className={`px-4 py-3 text-right ${getAmountColor(row.total)}`}>{formatCurrency(row.total)}</td>
                      <td className={`px-4 py-3 text-right ${getAmountColor(row.mtm)}`}>{formatCurrency(row.mtm)}</td>
                      <td className={`px-4 py-3 text-right ${getAmountColor(row.netPnl)}`}>{formatCurrency(row.netPnl)}</td>
                      <td className={`px-4 py-3 text-right ${getAmountColor(row.marginUsed)}`}>{formatCurrency(row.marginUsed)}</td>
                      <td className="px-4 py-3 text-right text-text-primary font-semibold">{row.trades}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex items-center justify-between mt-4 px-4 py-3 bg-surface-primary dark:bg-slate-800 rounded-lg border border-border-primary">
            <div className="text-xs text-text-secondary">
              Showing {currentPage * pageSize + 1} to {Math.min((currentPage + 1) * pageSize, totalRecords)} of {totalRecords} records
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 0}
                className="p-2 hover:bg-blue-100 dark:hover:bg-slate-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs text-text-primary font-semibold px-2">
                Page {currentPage + 1} of {totalPages}
              </span>
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages - 1 || totalPages === 0}
                className="p-2 hover:bg-blue-100 dark:hover:bg-slate-700 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </FilterLayout>
    </div>
    </div>

    {selectedUser && createPortal(
        <div className="fixed inset-0 flex items-center justify-center p-3 bg-black/70 backdrop-blur-md z-[9999]" onClick={() => setSelectedUser(null)}>
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl flex flex-col border border-gray-200/50 overflow-hidden" style={{ width: '98vw', height: '96vh', maxWidth: '1800px' }} onClick={(e) => e.stopPropagation()}>
                <UserDetailsModal
                    user={selectedUser}
                    onClose={() => setSelectedUser(null)}
                    onToggle={() => { }}
                />
            </div>
        </div>,
        document.body
    )}

    {selectedUserForScripts && !isModal && (
      <UserScriptPnlDetailModal
        isOpen={!!selectedUserForScripts}
        userId={selectedUserForScripts.userId}
        username={selectedUserForScripts.username}
        onClose={() => setSelectedUserForScripts(null)}
        fromDate={filters.fromDate}
        toDate={filters.toDate}
        exchange={filters.exchange}
        symbolToken={filters.selectedSymbol ? parseInt(String(filters.selectedSymbol), 10) : null}
      />
    )}

    {selectedUserForScripts && isModal && (
      <TradesModal
        isOpen={!!selectedUserForScripts}
        token={scriptToken}
        symbol={scriptDescription}
        userId={selectedUserForScripts.userId.toString()}
        username={selectedUserForScripts.username}
        onClose={() => setSelectedUserForScripts(null)}
        fromDate={filters.fromDate}
        toDate={filters.toDate}
        exchange={filters.exchange}
        isModalMode={true}
      />
    )}
    </>
  );
};

export default UserWisePnlSummary;
