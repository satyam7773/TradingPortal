import React, { useState, useEffect, useMemo } from 'react';
import { Users, ChevronLeft, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import FilterLayout from '../../components/FilterLayout';
import SearchableSelect from '../../components/ui/SearchableSelect';
import toast from 'react-hot-toast';
import userManagementService from '../../services/userManagementService';
import { useAppSelector } from '../../hooks/reduxHooks';
import { selectMarketTradeRight, selectDeleteTrade } from '../../store/selectors/authSelectors';

import UserDetailsModal from '../user-management/UserDetailsModal';
import DealBrkDetailsModal from './DealBrkDetailsModal';
import DurationDetailsModal from './DurationDetailsModal';
import DownloadReport from '../../components/DownloadReport';
import { useDownloadReport } from '../../hooks/useDownloadReport';
import { API_ENDPOINTS } from '../../config/apiConfig';
import { authFetchPost } from '../../utils/authFetch';

interface TradeData {
  id?: number;
  tradeId?: number;
  username: string;
  userId?: number;
  symbol: string;
  type: string;
  quantity: number;
  price: number;
  brokerage: number;
  pnl: number;
  duration: string;
  status: string;
  orderTime: string;
  executionTime: string;
  ipAddress: string;
  deviceId: string | null;
  referencePrice: number;
  orderMethod: string;
  exchange?: string;
  placedByUsername?: string;
  placedBy?:string;
}

let lastClickTime = 0;
let lastProcessedId: number | null = null;

const ManageTraders: React.FC = () => {
  // Initialize dates to today using en-CA format (YYYY-MM-DD)
  const today = new Date().toLocaleDateString('en-CA');

  const [filters, setFilters] = useState({
    live: false,
    fromDate: today,
    toDate: today,
    time: false,
    fromTime: '00:00:00',
    toTime: '23:59:59',
    status: '',
    orderType: '',
    buySell: '',
    exchange: '',
    ipDev: 'Default',
    duration: '',
    pnl: '',
    selectedUserId: 0,
    selectedSymbol: ''
  });

  const [trades, setTrades] = useState<TradeData[]>([]);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalRecords, setTotalRecords] = useState(0);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [selectedTradeId, setSelectedTradeId] = useState<number | null>(null);
  const [selectedTradeUserId, setSelectedTradeUserId] = useState<number | null>(null);
  const [isBrkModalOpen, setIsBrkModalOpen] = useState(false);
  const [isDealModalOpen, setIsDealModalOpen] = useState(false);
  const [isDurationModalOpen, setIsDurationModalOpen] = useState(false);
  const [selectedTradeIds, setSelectedTradeIds] = useState<Set<number>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const pageSize = 10;

  // Dynamic dropdown options
  const [users, setUsers] = useState<any[]>([]);
  const [exchanges, setExchanges] = useState<any[]>([]);
  const [symbols, setSymbols] = useState<any[]>([]);
  const [statuses] = useState(['PENDING', 'SUCCESS']);
  const [orderTypes] = useState(['Market', 'Limit']);
  const [buySellTypes] = useState(['BUY', 'SELL']);

  // Memoized user and symbol options for SearchableSelect
  const userOptions = useMemo(
    () => users.map((u) => ({
      id: u.userId,
      name: u.userName
    })),
    [users]
  );

  const symbolOptions = useMemo(
    () => symbols.map((s: any) => ({
      id: String(s.token || s.value),
      name: s.tradeSymbol || s.symbol || s.label || s
    })),
    [symbols]
  );

  // Get logged in user ID
  const userDataStr = localStorage.getItem('userData');
  const userData = userDataStr ? JSON.parse(userDataStr) : null;
  const loggedInUserId = userData?.userId;
  
  // Check if user is admin
  const roleId = userData?.roleId;
  const isAdminUser = roleId === 1 || roleId === 2 || roleId === 3;
  
  // Get hasMarketTradeRights from Redux
  const hasMarketTradeRights = useAppSelector(selectMarketTradeRight);
  const deleteTradeRight = useAppSelector(selectDeleteTrade);

  // Fetch users on component mount
  useEffect(() => {
    const loadMetadata = async () => {
      try {
        // Fetch users
        const usersResponse = await userManagementService.fetchOwnUsers(loggedInUserId);
        if (usersResponse?.responseCode === '0') {
          setUsers(usersResponse.data || []);
        }

        // Fetch exchanges
        const exchangesResponse = await userManagementService.fetchExchanges();
        if (Array.isArray(exchangesResponse) && exchangesResponse.length > 0) {
          setExchanges(exchangesResponse);
          
          // Set first exchange as default and fetch its symbols
          const firstExchangeName = exchangesResponse[0].name;
          setFilters(prev => ({ ...prev, exchange: firstExchangeName }));
          
          // Fetch symbols for the first exchange
          const symbolsResponse = await userManagementService.fetchSymbols(firstExchangeName);
          if (symbolsResponse?.responseCode === '0' && Array.isArray(symbolsResponse.data)) {
            setSymbols(symbolsResponse.data);
          }
        }
      } catch (error) {
        console.error('Error fetching metadata:', error);
      }
    };
    if (loggedInUserId) loadMetadata();
  }, [loggedInUserId]);

  // Fetch symbols for selected exchange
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
    } catch (error) {
      console.error('Error fetching symbols:', error);
    }
  };

  // Fetch symbols when exchange filter changes
  useEffect(() => {
    fetchSymbolsForExchange(filters.exchange || 'NSE');
  }, [filters.exchange]);

  // Initialize download hook
  const downloadReport = useDownloadReport({
    apiEndpoint: API_ENDPOINTS.REPORTS.TRADES_DOWNLOAD,
    filename: 'manage-trades',
    onBeforeDownload: () => setIsDownloading(true),
    onAfterDownload: () => setIsDownloading(false)
  });

  // Handle download with current filters
  const handleDownloadReport = async (format: 'pdf' | 'excel') => {
    if (trades.length === 0) {
      toast.error('No trades data to download');
      return;
    }

    try {
      await downloadReport.download(format, {
        userId: loggedInUserId,
        requestTimestamp: Date.now().toString(),
        data: {
          fromDate: filters.fromDate,
          toDate: filters.toDate,
          time: filters.time,
          fromTime: filters.fromTime,
          toTime: filters.toTime,
          page: currentPage,
          exchange: filters.exchange || 'All Exchanges',
          userId: loggedInUserId
        }
      }, {
        pdf: format === 'pdf'
      });
    } catch (error) {
      console.error('Download error:', error);
    }
  };

  // Fetch trades data
  const handleFetchTrades = async (page: number = 0, currentFilters?: typeof filters) => {
    if (!loggedInUserId) {
      toast.error('User not logged in');
      return;
    }

    setLoading(true);
    try {
      const filtersToUse = currentFilters || filters;

      const targetUserId = filtersToUse.selectedUserId > 0 ? filtersToUse.selectedUserId : loggedInUserId;
      const payload: any = {
        userId: targetUserId,
        requestTimestamp: '',
        data: {
          fromDate: filtersToUse.fromDate,
          toDate: filtersToUse.toDate,
          time: filtersToUse.time,
          fromTime: filtersToUse.fromTime,
          toTime: filtersToUse.toTime,
          page: page,
          exchange: filtersToUse.exchange,
          userId: targetUserId
        }
      };

      // Only include optional fields if they have values
      if (filtersToUse.status) payload.data.status = filtersToUse.status;
      if (filtersToUse.orderType) payload.data.orderType = filtersToUse.orderType;
      if (filtersToUse.buySell) payload.data.side = filtersToUse.buySell;
      if (filtersToUse.ipDev && filtersToUse.ipDev !== 'Default') payload.data.ipDev = filtersToUse.ipDev;
      if (filtersToUse.duration) payload.data.duration = filtersToUse.duration;
      if (filtersToUse.pnl) payload.data.pnl = filtersToUse.pnl;
      if (filtersToUse.selectedSymbol) payload.data.token = filtersToUse.selectedSymbol;

      const response = await authFetchPost(API_ENDPOINTS.REPORTS.TRADES, payload);

      const result = await response.json();
      if (result?.responseCode === '0') {
        const tradesList = result.data?.trades || result.data?.content || [];
        console.log('API Response trades:', tradesList);
        if (Array.isArray(tradesList) && tradesList.length > 0) {
          console.log('First trade object:', tradesList[0]);
          console.log('First trade keys:', Object.keys(tradesList[0]));
        }
        setTrades(Array.isArray(tradesList) ? tradesList : []);
        const limit = result.data?.limit || 100;
        const totalSize = result.data?.total || result.data?.totalRecords || result.data?.size || tradesList.length;
        setTotalRecords(totalSize);
        // Calculate pages based on total records and limit
        const calculatedPages = Math.ceil(totalSize / limit);
        setTotalPages(calculatedPages);
        setCurrentPage(page);
      } else {
        setTrades([]);
        if (result?.responseMessage) toast.error(result.responseMessage);
      }
    } catch (error) {
      toast.error('Error fetching trades');
      setTrades([]);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 0 && newPage < totalPages) {
      handleFetchTrades(newPage);
    }
  };

  const handleDeleteTrades = async () => {
    // Check if user has permission to delete
    const userData = localStorage.getItem('userData');
    const user = userData ? JSON.parse(userData) : null;
    const roleId = user?.roleId;
    const isAdminUser = roleId === 1 || roleId === 2 || roleId === 3;

    if (!isAdminUser) {
      toast.error('You do not have permission to delete trades');
      return;
    }

    if (selectedTradeIds.size === 0) {
      toast.error('Please select trades to delete');
      return;
    }

    if (!window.confirm(`Are you sure you want to delete ${selectedTradeIds.size} trade(s)? This action cannot be undone.`)) {
      return;
    }

    setIsDeleting(true);
    try {
      const selectedIndices = Array.from(selectedTradeIds);
      const tradeIdsToDelete = selectedIndices.map(index => trades[index]?.tradeId || trades[index]?.id || 0);
      const response = await userManagementService.deleteTrades(loggedInUserId, loggedInUserId, tradeIdsToDelete);

      if (response?.responseCode === '0' || response?.success) {
        toast.success(`${selectedTradeIds.size} trade(s) deleted successfully`);
        setSelectedTradeIds(new Set());
        // Refresh the current page
        handleFetchTrades(currentPage);
      } else {
        toast.error(response?.responseMessage || response?.message || 'Failed to delete trades');
      }
    } catch (error: any) {
      console.error('Error deleting trades:', error);
      toast.error(error?.message || 'Error deleting trades');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSelectTrade = (index: number) => {
    const newSelected = new Set(selectedTradeIds);
    if (newSelected.has(index)) {
      newSelected.delete(index);
    } else {
      newSelected.add(index);
    }
    setSelectedTradeIds(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedTradeIds.size === trades.length) {
      setSelectedTradeIds(new Set());
    } else {
      const allIndices = new Set(trades.map((_, index) => index));
      setSelectedTradeIds(allIndices);
    }
  };

  const handleUserNameClick = (e: React.MouseEvent, username: string, userId: number | undefined | null) => {
    e.preventDefault();
    e.stopPropagation();

    console.log('handleUserNameClick called:', { username, userId, type: typeof userId });

    const currentTime = Date.now();

    if (!userId || userId === 0) {
      console.log('Click blocked - no valid userId:', userId);
      return;
    }

    if (lastProcessedId === userId && currentTime - lastClickTime < 800) {
      console.log('Click blocked - duplicate within 800ms');
      return;
    }

    const userDataStr = localStorage.getItem('userData');
    const loggedInUser = userDataStr ? JSON.parse(userDataStr) : null;
    if (loggedInUser?.roleId === 4) {
      console.log('Click blocked - roleId 4');
      return;
    }

    lastClickTime = currentTime;
    lastProcessedId = userId;

    const placeholderUser: any = {
      id: userId.toString(),
      username: username,
      name: username,
      isActive: true
    };

    console.log('Setting selectedUser:', placeholderUser);
    setSelectedUser(placeholderUser);
  };

  // Load initial metadata and fetch trades on page load
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setInitialLoading(true);

        // Fetch users
        const usersResponse = await userManagementService.fetchOwnUsersForUserwiseforManageTrades(loggedInUserId);
        if (usersResponse?.responseCode === '0' && Array.isArray(usersResponse.data)) {
          setUsers(usersResponse.data);
        }

        // Fetch exchanges
        const exchangesResponse = await userManagementService.fetchExchanges();
        if (Array.isArray(exchangesResponse) && exchangesResponse.length > 0) {
          setExchanges(exchangesResponse);
          const defaultExchange = exchangesResponse[0].name;
          setFilters(prev => ({ ...prev, exchange: defaultExchange }));
          
          // Fetch symbols for the default exchange on page load
          const symbolsResponse = await userManagementService.fetchSymbols(defaultExchange);
          if (symbolsResponse) {
            let symbolsData = symbolsResponse;
            // Handle both auto-unwrapped (array) and non-unwrapped (object with data) responses
            if (symbolsResponse?.responseCode === '0' && symbolsResponse.data) {
              symbolsData = symbolsResponse.data;
            }
            if (Array.isArray(symbolsData) && symbolsData.length > 0) {
              setSymbols(symbolsData);
            }
          }
        }

      } catch (error) {
        toast.error('Failed to load metadata');
      } finally {
        setInitialLoading(false);
      }
    };

    loadInitialData();
  }, []);

  // Fetch trades when exchange is set
  useEffect(() => {
    if (!initialLoading && filters.exchange) {
      handleFetchTrades();
    }
  }, [initialLoading, filters.exchange]);

  // Fetch symbols when exchange changes
  useEffect(() => {
    if (filters.exchange) {
      const fetchSymbols = async () => {
        try {
          const response = await userManagementService.fetchSymbols(filters.exchange);
          let symbolsData = response;
          // Handle both auto-unwrapped (array) and non-unwrapped (object with data) responses
          if (response?.responseCode === '0' && response.data) {
            symbolsData = response.data;
          }
          if (Array.isArray(symbolsData) && symbolsData.length > 0) {
            setSymbols(symbolsData);
          } else {
            setSymbols([]);
          }
        } catch (error) {
          setSymbols([]);
        }
      };
      fetchSymbols();
    }
  }, [filters.exchange]);

  // Auto-refresh when live toggle is on (every 5 seconds)
  useEffect(() => {
    if (!filters.live) return;

    const interval = setInterval(() => {
      handleFetchTrades(currentPage, filters);
    }, 5000);

    return () => clearInterval(interval);
  }, [filters, currentPage]);

  const handleFilterChange = (field: string, value: any) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  const handleClearFilters = () => {
    const today = new Date().toLocaleDateString('en-CA');
    const exchange = exchanges.length > 0 ? exchanges[0].name : '';
    setFilters({
      live: false,
      fromDate: today,
      toDate: today,
      time: false,
      fromTime: '00:00:00',
      toTime: '23:59:59',
      status: '',
      orderType: '',
      buySell: '',
      exchange,
      ipDev: 'Default',
      duration: '',
      pnl: '',
      selectedUserId: 0,
      selectedSymbol: ''
    });
    setTrades([]);
    setSortColumn(null);
    setCurrentPage(0);
  };

  // Column sorting logic
  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  // Apply sorting to trades
  const sortedTrades = useMemo(() => {
    let result = [...trades];

    // Apply sorting
    if (sortColumn) {
      result.sort((a, b) => {
        let aVal: any = a[sortColumn as keyof TradeData];
        let bVal: any = b[sortColumn as keyof TradeData];

        // Handle null/undefined values
        if (aVal == null && bVal == null) return 0;
        if (aVal == null) return sortDirection === 'asc' ? 1 : -1;
        if (bVal == null) return sortDirection === 'asc' ? -1 : 1;

        if (typeof aVal === 'string' && typeof bVal === 'string') {
          aVal = aVal.toLowerCase();
          bVal = bVal.toLowerCase();
        }

        if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [trades, sortColumn, sortDirection]);

  const getSortIcon = (column: string) => {
    if (sortColumn !== column) return <ArrowUpDown className="w-3 h-3 text-slate-400" />;
    return sortDirection === 'asc' ? 
      <ArrowUp className="w-3 h-3 text-blue-600 dark:text-blue-400" /> : 
      <ArrowDown className="w-3 h-3 text-blue-600 dark:text-blue-400" />;
  };

  return (
    <>
      <FilterLayout
        filterWidthClass="lg:w-[16%]"
        header={(
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-gradient-to-r from-orange-500 to-red-600 rounded-full flex items-center justify-center shadow-lg">
                <Users className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-slate-800 to-slate-600 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
                  Manage Trades
                </h1>
                <p className="text-xs text-gray-500 dark:text-gray-400">{trades.length} trades found</p>
              </div>
            </div>
            {selectedTradeIds.size > 0 && isAdminUser && deleteTradeRight && (
              <button
                onClick={handleDeleteTrades}
                disabled={isDeleting}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition inline-flex items-center gap-2 shadow-md disabled:opacity-50"
              >
                Delete {selectedTradeIds.size > 0 && `(${selectedTradeIds.size})`}
              </button>
            )}
          </div>
        )}
        filters={(
          <>
            <div className="space-y-4">
              {/* Live Toggle */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-tight">Auto Refresh</label>
                <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-500 italic">{filters.live ? '🔴 Live - Every 5s' : 'Off'}</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input 
                      type="checkbox" 
                      className="sr-only peer" 
                      checked={filters.live} 
                      onChange={() => handleFilterChange('live', !filters.live)} 
                    />
                    <div className="w-9 h-5 bg-slate-300 dark:bg-slate-600 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-blue-500 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all"></div>
                  </label>
                </div>
              </div>

              {/* From Date */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">From</label>
                <input
                  type="date"
                  value={filters.fromDate}
                  onChange={(e) => handleFilterChange('fromDate', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              {/* To Date */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">To</label>
                <input
                  type="date"
                  value={filters.toDate}
                  onChange={(e) => handleFilterChange('toDate', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              {/* Time Toggle */}
              <div className="flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-slate-700/50 rounded-lg">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Time</label>
                <button
                  onClick={() => handleFilterChange('time', !filters.time)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${filters.time ? 'bg-blue-600' : 'bg-gray-300 dark:bg-slate-600'
                    }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${filters.time ? 'translate-x-6' : 'translate-x-1'
                      }`}
                  />
                </button>
              </div>

              {/* Time Inputs - Only visible when time toggle is on */}
              {filters.time && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">From Time</label>
                    <input
                      type="time"
                      value={filters.fromTime}
                      onChange={(e) => handleFilterChange('fromTime', e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">To Time</label>
                    <input
                      type="time"
                      value={filters.toTime}
                      onChange={(e) => handleFilterChange('toTime', e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </>
              )}

              {/* Status */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Status</label>
                <select
                  value={filters.status}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">All</option>
                  {statuses.map(status => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>

              {/* Order Type */}
              {/* <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Order Type</label>
                <select
                  value={filters.orderType}
                  onChange={(e) => handleFilterChange('orderType', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">All</option>
                  {orderTypes.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div> */}

              {/* Buy/Sell Type */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Buy/Sell Type</label>
                <select
                  value={filters.buySell}
                  onChange={(e) => handleFilterChange('buySell', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Both</option>
                  {buySellTypes.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {/* Order Type */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Order Type</label>
                <select
                  value={filters.orderType}
                  onChange={(e) => handleFilterChange('orderType', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">All</option>
                  <option value="MARKET">Market</option>
                  <option value="LIMIT">Limit</option>
                  <option value="SL">Stop Loss</option>
                </select>
              </div>

              {/* Username */}
              <SearchableSelect
                label="Username :"
                items={userOptions}
                selectedId={filters.selectedUserId}
                onSelect={(userId) => handleFilterChange('selectedUserId', Number(userId))}
                placeholder="Search user..."
              />

              {/* Exchange */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Exchange</label>
                <select
                  value={filters.exchange}
                  onChange={(e) => handleFilterChange('exchange', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  {exchanges.map(exchange => (
                    <option key={exchange.name} value={exchange.name}>{exchange.name}</option>
                  ))}
                </select>
              </div>

              {/* Symbol */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Symbol</label>
                  {filters.selectedSymbol && (
                    <button
                      onClick={() => {
                        handleFilterChange('selectedSymbol', '');
                        setTrades([]);
                      }}
                      className="text-xs px-2 py-1 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700 rounded transition"
                    >
                      ✕ Clear
                    </button>
                  )}
                </div>
                <SearchableSelect
                  items={symbolOptions}
                  selectedId={filters.selectedSymbol}
                  onSelect={(symbol) => handleFilterChange('selectedSymbol', String(symbol))}
                  placeholder="Search symbol..."
                />
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => handleFetchTrades()}
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-orange-500 to-red-600 text-white rounded-lg hover:from-orange-600 hover:to-red-700 transition-all duration-200 text-sm font-semibold shadow-lg disabled:opacity-60"
                >
                  {loading ? 'Loading...' : 'View'}
                </button>
                <button
                  onClick={() => {
                    const allExchangesValue = 'All Exchanges';
                    setFilters(prev => ({
                      ...prev,
                      selectedUserId: 0,
                      selectedSymbol: '',
                      status: '',
                      orderType: '',
                      buySell: '',
                      exchange: allExchangesValue,
                      duration: '',
                      pnl: ''
                    }));
                    setTrades([]);
                  }}
                  className="flex-1 px-4 py-2 bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-slate-600 transition-all duration-200 text-sm font-semibold"
                >
                  Clear
                </button>
              </div>

              {/* Advance Filter Section */}
              <div className="border-t border-gray-200 dark:border-slate-600 pt-4 mt-4">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 uppercase">Advance Filter</h3>

                {/* IP / Dev */}
                <div className="mb-3">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">IP / Dev</label>
                  <select
                    value={filters.ipDev}
                    onChange={(e) => setFilters({ ...filters, ipDev: e.target.value })}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="Default">Default</option>
                    <option value="IPAddress Base All">IPAddress Base All</option>
                    <option value="IPAddress Base Summary">IPAddress Base Summary</option>
                    <option value="Deviceid Base All">Deviceid Base All</option>
                    <option value="Deviceid Base Summary">Deviceid Base Summary</option>
                  </select>
                </div>

                {/* Duration */}
                <div className="mb-3">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Duration (M)</label>
                  <input
                    type="number"
                    value={filters.duration}
                    onChange={(e) => setFilters({ ...filters, duration: e.target.value })}
                    placeholder="60"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                {/* P/L */}
                <div className="mb-3">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">P/L</label>
                  <input
                    type="number"
                    value={filters.pnl}
                    onChange={(e) => setFilters({ ...filters, pnl: e.target.value })}
                    placeholder="10.000"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                {/* Apply Advanced Filter */}
                <div className="flex gap-2 mt-3">
                  <button className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-all duration-200 text-sm font-semibold">
                    Apply
                  </button>
                  <button
                    onClick={() => setFilters({ ...filters, ipDev: 'Default', duration: '', pnl: '' })}
                    className="flex-1 px-4 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-lg transition-all duration-200 text-sm font-semibold"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Download Report Section */}
              <div className="border-t border-gray-200 dark:border-slate-600 pt-4 mt-4">
                <DownloadReport
                  onDownload={handleDownloadReport}
                  isDisabled={isDownloading || trades.length === 0}
                  label="Download Report :"
                />
              </div>
            </div>
          </>
        )}
      >
        <div className="flex-1 flex flex-col bg-white/80 dark:bg-slate-800/90 backdrop-blur-xl rounded-xl border border-slate-200/60 dark:border-slate-700/60 shadow-lg overflow-hidden">
          <div className="flex-1 overflow-auto min-h-0 scrollbar-thin">
            <table className="w-full border-collapse min-w-max">
                <thead>
                  <tr className="bg-gradient-to-r from-slate-100 to-blue-100 dark:from-slate-700 dark:to-slate-600 border-b border-gray-200/50 dark:border-slate-600/50">
                    {isAdminUser && deleteTradeRight && (
                      <th className="text-center px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={selectedTradeIds.size === sortedTrades.length && sortedTrades.length > 0}
                          onChange={handleSelectAll}
                          className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                        />
                      </th>
                    )}
                    <th className="text-left px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('username')}>
                      <div className="flex items-center gap-2">Username {getSortIcon('username')}</div>
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('symbol')}>
                      <div className="flex items-center gap-2">Symbol {getSortIcon('symbol')}</div>
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('exchange')}>
                      <div className="flex items-center gap-2">Exchange {getSortIcon('exchange')}</div>
                    </th>
                    <th className="text-center px-8 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('type')}>
                      <div className="flex items-center justify-center gap-2">Type {getSortIcon('type')}</div>
                    </th>
                    <th className="text-center px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('quantity')}>
                      <div className="flex items-center justify-center gap-2">Quantity {getSortIcon('quantity')}</div>
                    </th>
                    <th className="text-right px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('price')}>
                      <div className="flex items-center justify-end gap-2">Price {getSortIcon('price')}</div>
                    </th>
                    <th className="text-right px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('brokerage')}>
                      <div className="flex items-center justify-end gap-2">Brk {getSortIcon('brokerage')}</div>
                    </th>
                    <th className="text-right px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('pnl')}>
                      <div className="flex items-center justify-end gap-2">Deal {getSortIcon('pnl')}</div>
                    </th>
                    <th className="text-center px-16 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap min-w-[200px] cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('duration')}>
                      <div className="flex items-center justify-center gap-2">Duration {getSortIcon('duration')}</div>
                    </th>
                    <th className="text-center px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('status')}>
                      <div className="flex items-center justify-center gap-2">Status {getSortIcon('status')}</div>
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('orderTime')}>
                      <div className="flex items-center gap-2">Order Time {getSortIcon('orderTime')}</div>
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('executionTime')}>
                      <div className="flex items-center gap-2">Execution Time {getSortIcon('executionTime')}</div>
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('ipAddress')}>
                      <div className="flex items-center gap-2">IPAddress {getSortIcon('ipAddress')}</div>
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('deviceId')}>
                      <div className="flex items-center gap-2">DeviceId {getSortIcon('deviceId')}</div>
                    </th>
                    <th className="text-right px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('referencePrice')}>
                      <div className="flex items-center justify-end gap-2">Reference Price {getSortIcon('referencePrice')}</div>
                    </th>
                    <th className="text-center px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition" onClick={() => handleSort('orderMethod')}>
                      <div className="flex items-center justify-center gap-2">Order Method {getSortIcon('orderMethod')}</div>
                    </th>
                    {/* <th className="text-left px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">Placed By</th> */}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200/50 dark:divide-slate-700/50">
                  {sortedTrades.length === 0 ? (
                    <tr>
                      <td colSpan={18} className="px-4 py-12 text-center">
                        <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300 mb-2">No trades found</h3>
                        <p className="text-slate-500 dark:text-slate-400">Adjust your filters and click "View" to load trades</p>
                      </td>
                    </tr>
                  ) : sortedTrades.map((trade, index) => {
                    const typeColorClass = trade.type?.toUpperCase().startsWith('BUY')
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400';
                    const typeBgClass = trade.type?.toUpperCase().startsWith('BUY')
                      ? 'bg-emerald-100 dark:bg-emerald-900/30'
                      : 'bg-red-100 dark:bg-red-900/30';
                    const pnlColorClass = trade.pnl >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400';

                    return (
                      <tr
                        key={index}
                        className="hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 dark:hover:from-slate-700/50 dark:hover:to-slate-600/50 transition-all duration-200"
                      >
                        {/* Checkbox */}
                        {isAdminUser && deleteTradeRight && (
                          <td className="px-4 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={selectedTradeIds.has(index)}
                              onChange={() => handleSelectTrade(index)}
                              className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                            />
                          </td>
                        )}

                        {/* Username */}
                        <td className="px-4 py-3 text-sm font-semibold text-blue-600 dark:text-blue-400 cursor-pointer hover:underline">
                          <span
                            onClick={(e) => {
                              console.log('Span onClick triggered. Trade:', { username: trade.username, userId: trade.userId });
                              handleUserNameClick(e, trade.username, trade.userId);
                            }}
                            className="hover:opacity-80 transition-opacity"
                          >
                            {trade.username}
                          </span>
                        </td>

                        {/* Symbol */}
                        <td className="px-4 py-3 text-sm font-bold text-slate-800 dark:text-white">
                          {trade.symbol}
                        </td>

                        {/* Exchange */}
                        <td className="px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded">
                          {trade.exchange || '-'}
                        </td>

                        {/* Type (BUY/SELL) */}
                        <td className="px-8 py-3 text-center">
                          <span className={`text-xs font-bold ${trade.type?.toUpperCase().startsWith('BUY') ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                            {trade.type}
                          </span>
                        </td>

                        {/* Quantity */}
                        <td className={`px-4 py-3 text-sm font-bold text-center ${typeColorClass}`}>
                          {trade.quantity}
                        </td>

                        {/* Price */}
                        <td className={`px-4 py-3 text-sm text-right font-mono font-bold ${typeColorClass}`}>
                          {trade.price?.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}
                        </td>

                        {/* Brk (Brokerage) */}
                        <td
                          className="px-4 py-3 text-sm text-right text-blue-600 dark:text-blue-400 font-mono cursor-pointer hover:underline hover:opacity-80 transition-opacity"
                          onClick={() => {
                            const tradeId = (trade as any).id || (trade as any).tradeId;
                            if (tradeId) {
                              setSelectedTradeId(tradeId);
                              setIsBrkModalOpen(true);
                            } else {
                              toast.error('Trade ID not found');
                            }
                          }}
                        >
                          {trade.brokerage}
                        </td>

                        {/* Deal (P&L) */}
                        <td 
                          className={`px-4 py-3 text-sm text-right font-mono font-bold cursor-pointer hover:underline hover:opacity-80 transition-opacity ${pnlColorClass}`}
                          onClick={() => {
                            const tradeId = (trade as any).id || (trade as any).tradeId;
                            if (tradeId) {
                              setSelectedTradeId(tradeId);
                              setIsDealModalOpen(true);
                            } else {
                              toast.error('Trade ID not found');
                            }
                          }}
                        >
                          {trade.pnl?.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}
                        </td>

                        {/* Duration */}
                        <td 
                          className={`px-16 py-3 text-xs text-center min-w-[200px] ${
                            trade.duration 
                              ? 'text-blue-600 dark:text-blue-400 underline cursor-pointer hover:opacity-80 transition-opacity' 
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                          onClick={() => {
                            if (!trade.duration) return;
                            const tradeId = (trade as any).id || (trade as any).tradeId;
                            if (tradeId) {
                              setSelectedTradeId(tradeId);
                              setSelectedTradeUserId(trade.userId || null);
                              setIsDurationModalOpen(true);
                            } else {
                              toast.error('Trade ID not found');
                            }
                          }}
                        >
                          {trade.duration || '-'}
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3 text-sm text-center">
                          <span className={`px-2 py-1 rounded text-xs font-semibold ${trade.status === 'Successful'
                              ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                              : trade.status === 'Pending'
                                ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300'
                                : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                            }`}>
                            {trade.status}
                          </span>
                        </td>

                        {/* Order Time */}
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {trade.orderTime ? new Date(trade.orderTime).toLocaleString() : '-'}
                        </td>

                        {/* Execution Time */}
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {trade.executionTime ? new Date(trade.executionTime).toLocaleString() : '-'}
                        </td>

                        {/* IP Address */}
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {trade.ipAddress || '-'}
                        </td>

                        {/* Device ID */}
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 font-mono max-w-xs truncate" title={trade.deviceId || ''}>
                          {trade.deviceId || '-'}
                        </td>

                        {/* Reference Price */}
                        <td className="px-4 py-3 text-xs text-right text-slate-600 dark:text-slate-300 font-mono">
                          {trade.referencePrice ? trade.referencePrice.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 }) : '-'}
                        </td>

                        {/* Order Method */}
                        <td className="px-4 py-3 text-xs text-center text-slate-600 dark:text-slate-300 whitespace-nowrap font-semibold">
                          {trade.orderMethod || '-'}
                        </td>

                        {/* Placed By */}
                        {/* <td className="px-4 py-3 text-xs text-left text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {trade.placedBy || '-'}
                        </td> */}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          <div className="flex-shrink-0 px-4 py-4 border-t border-gray-200/50 dark:border-slate-600/50 bg-gradient-to-r from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-800 dark:via-slate-800 dark:to-slate-700 shadow-lg">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600 dark:text-slate-400">
                Showing <span className="font-semibold text-slate-900 dark:text-white">{sortedTrades.length}</span> of{' '}
                <span className="font-semibold text-slate-900 dark:text-white">{totalRecords}</span> trades
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 0 || loading}
                  className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 disabled:opacity-40 transition shadow-sm inline-flex items-center gap-2"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>
                <span className="px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 rounded-lg">
                  Page {currentPage + 1} of {totalPages}
                </span>
                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage >= totalPages - 1 || loading}
                  className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 disabled:opacity-40 transition shadow-sm inline-flex items-center gap-2"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </FilterLayout>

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

      {/* Deal Brokerage Details Modal */}
      <DealBrkDetailsModal
        isOpen={isBrkModalOpen}
        tradeId={selectedTradeId || 0}
        userId={loggedInUserId}
        onClose={() => {
          setIsBrkModalOpen(false);
          setSelectedTradeId(null);
        }}
      />

      {/* Deal Details Modal */}
      <DealBrkDetailsModal
        isOpen={isDealModalOpen}
        tradeId={selectedTradeId || 0}
        userId={loggedInUserId}
        onClose={() => {
          setIsDealModalOpen(false);
          setSelectedTradeId(null);
        }}
      />

      {/* Duration Details Modal */}
      <DurationDetailsModal
        isOpen={isDurationModalOpen}
        tradeId={selectedTradeId || 0}
        userId={selectedTradeUserId || loggedInUserId}
        onClose={() => {
          setIsDurationModalOpen(false);
          setSelectedTradeId(null);
          setSelectedTradeUserId(null);
        }}
      />
    </>
  );
};

export default ManageTraders;
