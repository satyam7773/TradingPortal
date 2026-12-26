import React, { useState, useEffect, useCallback } from 'react';
import { Search, Plus, User, MoreHorizontal, Settings, Edit, X, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useAppSelector } from '../../hooks/reduxHooks';
import { useTabs } from '../../hooks/useTabs';
import { userManagementService } from '../../services';
import toast from 'react-hot-toast';
import FilterLayout from '../../components/FilterLayout';
import UserDetailsModal from './UserDetailsModal';
import IntradaySquareOffModal from './IntradaySquareOffModal';
import MarketTradeRightsModal from './MarketTradeRightsModal';
import AdminRightsModal from './AdminRightsModal';
import ChangePassword from './user-details-tabs/ChangePassword';
import SharingDetails from './user-details-tabs/SharingDetails';
import AddCredits from './user-details-tabs/AddCredits';
import { navigateWithScrollToTop } from '../../utils/navigation';
import CarryForwardMarginModal from './CarryForwardMarginModal';
import MarginSquareOffModal from './MarginSquareOffModal';
import TradeDurationRankModal from './TradeDurationRankModal';
import ExchangewiseLotLimitModal from './ExchangewiseLotLimitModal';
import AccountLimit from './user-details-tabs/AccountLimit';
import { useSorting } from '../../hooks/useSorting';

interface UserData {
  id: string;
  username: string;
  name: string;
  type: 'Client' | 'Master' | 'Admin';
  parent: string;
  parentName: string;
  credit: number;
  balance: number;
  parentCredits: number;
  sharing: number | null;
  bet: boolean;
  closeOut: boolean;
  margin: boolean;
  status: boolean;
  creditLimit: boolean;
  creditBasedMargin: boolean;
  betEnabled: boolean;
  closeOutEnabled: boolean;
  marginEnabled: boolean;
  statusEnabled: boolean;
  creditLimitEnabled: boolean;
  creditBasedMarginEnabled: boolean;
  createdDate: string;
  ipAddress: string;
  deviceId: string;
  lastLogin: string;
  isActive: boolean;
  mtrToggleEnabled?: boolean;
  marketTradeRight?: boolean;
  parentId:any;
  freshStopLoss: boolean;
  freshStopLossEnabled: boolean;
  manualOrder: boolean;
  manualOrderEnabled: boolean;
  deleteTrade: boolean;
  deleteTradeEnabled: boolean;
  rental: boolean;
}

interface ToggleSetting {
  toggle: string;
  value: boolean;
  toggleEnabled: boolean;
}

interface ApiUser {
  userId: number;
  name: string;
  username: string;
  roleId: number;
  parentId: number;
  balance: number;
  credits: number;
  parentCredits: number;
  isBlocked: boolean;
  brkSharing: number | null;
  pnlSharing: number | null;
  addMaster: boolean;
  createdAt: number | string | null;
  ipAddress: string | null;
  deviceId: string | null;
  lastLoginDate: number | string | null;
  city: string | null;
  userSettingsToggles: ToggleSetting[];
  parentName: string;
  parentUsername: string;
  isActive: boolean;
  rental?: boolean;
}

const UserList: React.FC = () => {
  const USER_LIST_CACHE_KEY = 'userListCache';
  const USER_LIST_CACHE_TIME_KEY = 'userListCacheTime';
  const USER_LIST_CACHE_FILTER_TYPE_KEY = 'userListCacheFilterType';
  const CACHED_USER_ID_KEY = 'cachedUserId';
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [userFilterType, setUserFilterType] = useState<'OWN' | 'ALL'>('OWN');
  const [filterUserType, setFilterUserType] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('Active');
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserData[]>([]);
  const [openActionMenu, setOpenActionMenu] = useState<string | null>(null);
  const [selectedUserForPasswordChange, setSelectedUserForPasswordChange] = useState<any>(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [selectedUserForInvestorPassword, setSelectedUserForInvestorPassword] = useState<any>(null);
  const [showInvestorPasswordModal, setShowInvestorPasswordModal] = useState(false);
  const [selectedUserForSharingDetails, setSelectedUserForSharingDetails] = useState<any>(null);
  const [showSharingModal, setShowSharingModal] = useState(false);
  const [selectedUserForAddCredits, setSelectedUserForAddCredits] = useState<any>(null);
  const [showAddCreditsModal, setShowAddCreditsModal] = useState(false);
  const [creditTransType, setCreditTransType] = useState<'Credit' | 'Debit'>('Credit');
  const [creditAmount, setCreditAmount] = useState('');
  const [creditNote, setCreditNote] = useState('');
  const [isSubmittingCredit, setIsSubmittingCredit] = useState(false);
  const [creditError, setCreditError] = useState('');
  const [actionMenuPosition, setActionMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const [actionMenuUserId, setActionMenuUserId] = useState<string | null>(null);
  const [selectedUserForIntradaySquareOff, setSelectedUserForIntradaySquareOff] = useState<any>(null);
  const [showIntradaySquareOffModal, setShowIntradaySquareOffModal] = useState(false);
  const [showCarryForwardMarginModal, setShowCarryForwardMarginModal] = useState(false);
  const [selectedUserForCarryForwardMargin, setSelectedUserForCarryForwardMargin] = useState(null);
  const [selectedUserForMarketTradeRights, setSelectedUserForMarketTradeRights] = useState<any>(null);
  const [showMarketTradeRightsModal, setShowMarketTradeRightsModal] = useState(false);
  const [selectedUserForAdminRights, setSelectedUserForAdminRights] = useState<any>(null);
  const [showAdminRightsModal, setShowAdminRightsModal] = useState(false);
  const { user: loggedInUser } = useAppSelector(state => state.auth);
  const [showMarginModal, setShowMarginModal] = useState(false);
  const [selectedUserForMargin, setSelectedUserForMargin] = useState<any>(null);
  const { addTab, tabs, removeTab } = useTabs();
  const [showDurationModal, setShowDurationModal] = useState(false);
  const [selectedUserForDuration, setSelectedUserForDuration] = useState<any>(null);
  const [showExchangewiseLotLimitModal, setShowExchangewiseLotLimitModal] = useState(false);
  const [selectedUserForExchangewiseLotLimit, setSelectedUserForExchangewiseLotLimit] = useState<any>(null);
  const [showAccountLimitModal, setShowAccountLimitModal] = useState(false);
  const [selectedUserForAccountLimit, setSelectedUserForAccountLimit] = useState<any>(null);
  const [showFreshStopLossModal, setShowFreshStopLossModal] = useState(false);
  const [selectedUserForFreshStopLoss, setSelectedUserForFreshStopLoss] = useState<any>(null);

  const clearUserListCache = useCallback(() => {
    sessionStorage.removeItem(USER_LIST_CACHE_KEY);
    sessionStorage.removeItem(USER_LIST_CACHE_TIME_KEY);
    sessionStorage.removeItem(USER_LIST_CACHE_FILTER_TYPE_KEY);
  }, []);

  const setUserListCache = useCallback((transformedUsers: UserData[], filterType: 'OWN' | 'ALL') => {
    sessionStorage.setItem(USER_LIST_CACHE_KEY, JSON.stringify(transformedUsers));
    sessionStorage.setItem(USER_LIST_CACHE_TIME_KEY, Date.now().toString());
    sessionStorage.setItem(USER_LIST_CACHE_FILTER_TYPE_KEY, filterType);
  }, []);

  // Function to refetch user list
  const refetchUserList = useCallback(async () => {
    try {
      const response = await userManagementService.getUserList(userFilterType);
      if (response?.responseCode === '0' || response?.responseCode === '1000') {
        const apiUsers: ApiUser[] = response.data?.userList || [];
        const transformedUsers = apiUsers.map(transformApiUser);
        setUsers(transformedUsers);
        setUserListCache(transformedUsers, userFilterType);
      }
    } catch (error: any) {
      // Error refreshing user list
    }
  }, [setUserListCache, userFilterType]);

  const getRoleType = (roleId: number): 'Client' | 'Master' | 'Admin' => {
    switch (roleId) {
      case 1: return 'Admin';
      case 2: return 'Admin';
      case 3: return 'Master';
      case 4: return 'Client';
      default: return 'Client';
    }
  };

  const transformApiUser = (apiUser: ApiUser): UserData => {
    // Extract toggle values from userSettingsToggles array
    const getToggleValue = (toggleName: string): boolean => {
      const toggle = apiUser.userSettingsToggles?.find(t => t.toggle === toggleName);
      return toggle?.value ?? false;
    };

    // Extract toggleEnabled values
    const getToggleEnabled = (toggleName: string): boolean => {
      const toggle = apiUser.userSettingsToggles?.find(t => t.toggle === toggleName);
      return toggle?.toggleEnabled ?? false;
    };

    // Format dates
    const formatDate = (timestamp: number | string | null): string => {
      if (!timestamp) return 'N/A';
      const numTimestamp = typeof timestamp === 'string' ? parseInt(timestamp) : timestamp;
      return new Date(numTimestamp).toLocaleString();
    };

    return {
      id: apiUser.userId.toString(),
      username: apiUser.username,
      name: apiUser.name,
      type: getRoleType(apiUser.roleId),
      parent: apiUser.parentUsername || `Parent-${apiUser.parentId}`,
      parentName: apiUser.parentName || apiUser.parentUsername || 'N/A',
      credit: apiUser.credits,
      balance: apiUser.balance,
      parentCredits: apiUser.parentCredits || 0,
      sharing: apiUser.pnlSharing,
      bet: getToggleValue('bet'),
      closeOut: getToggleValue('closeOnly'),
      margin: getToggleValue('marginSquareOff'),
      status: getToggleValue('status'),
      creditLimit: !apiUser.isBlocked,
      creditBasedMargin: getToggleValue('creditBasedMargin'),
      betEnabled: getToggleEnabled('bet'),
      closeOutEnabled: getToggleEnabled('closeOnly'),
      marginEnabled: getToggleEnabled('marginSquareOff'),
      statusEnabled: getToggleEnabled('status'),
      freshStopLoss: getToggleValue('freshStopLoss'),
      freshStopLossEnabled: getToggleEnabled('freshStopLoss'),
      creditLimitEnabled: true, // creditLimit doesn't have toggleEnabled in API
      creditBasedMarginEnabled: getToggleEnabled('creditBasedMargin'),
      createdDate: formatDate(apiUser.createdAt),
      ipAddress: apiUser.ipAddress || 'N/A',
      deviceId: apiUser.deviceId || 'N/A',
      lastLogin: formatDate(apiUser.lastLoginDate),
      isActive: apiUser.isActive ?? true,
      manualOrder: getToggleValue('manualOrder'),
      manualOrderEnabled: getToggleEnabled('manualOrder'),
      deleteTrade: getToggleValue('deleteTrade'),
      deleteTradeEnabled: getToggleEnabled('deleteTrade'),
      marketTradeRight: (getToggleValue('marketTradeRight') || (apiUser as any).marketTradeRight) ?? false,
      mtrToggleEnabled: (getToggleEnabled('marketTradeRight') || (apiUser as any).mtrToggleEnabled) ?? false,
      rental: apiUser.rental ?? false,
    };
  };

  useEffect(() => {
    // Clear cache when logged-in user changes (logout/login with different user)
    const storedUserId = localStorage.getItem('userId');
    const currentLoggedInUserId = loggedInUser?.userId || storedUserId;

    // Check if we have a cached userId and it differs from current user
    const cachedUserId = sessionStorage.getItem(CACHED_USER_ID_KEY);

    if (!currentLoggedInUserId) {
      // No user logged in (logout detected) - clear all caches
      clearUserListCache();
      sessionStorage.removeItem(CACHED_USER_ID_KEY);
      setUsers([]);
    } else if (cachedUserId && cachedUserId !== String(currentLoggedInUserId)) {
      // User has changed - clear all caches
      clearUserListCache();
      sessionStorage.removeItem(CACHED_USER_ID_KEY);
    } else if (currentLoggedInUserId && !cachedUserId) {
      // Store current user ID for future comparison
      sessionStorage.setItem(CACHED_USER_ID_KEY, String(currentLoggedInUserId));
    }
  }, [CACHED_USER_ID_KEY, clearUserListCache, loggedInUser]);

  useEffect(() => {
    // Check if we have cached data
    const cachedData = sessionStorage.getItem(USER_LIST_CACHE_KEY);
    const cacheTimestamp = sessionStorage.getItem(USER_LIST_CACHE_TIME_KEY);
    const cachedFilterType = sessionStorage.getItem(USER_LIST_CACHE_FILTER_TYPE_KEY);
    const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

    if (cachedData && cacheTimestamp && cachedFilterType === userFilterType) {
      const age = Date.now() - parseInt(cacheTimestamp);
      if (age < CACHE_DURATION) {
        const cachedUsers = JSON.parse(cachedData);
        // Validate cache structure - check if it has the correct fields including sharing from pnlSharing and parentCredits
        const isValidCache = cachedUsers.length === 0 || (
          cachedUsers[0].hasOwnProperty('betEnabled') &&
          cachedUsers[0].hasOwnProperty('statusEnabled') &&
          cachedUsers[0].hasOwnProperty('sharing') &&
          cachedUsers[0].hasOwnProperty('parentCredits') &&
          cachedUsers[0].hasOwnProperty('isActive') &&
          cachedUsers[0].hasOwnProperty('deleteTrade') &&
          cachedUsers[0].hasOwnProperty('rental')
        );

        if (isValidCache) {
          setUsers(cachedUsers);
          setLoading(false);
          return;
        } else {
          clearUserListCache();
        }
      }
    }
    const fetchUserList = async () => {
      setLoading(true);
      try {
        const response = await userManagementService.getUserList(userFilterType);
        if (response?.responseCode === '0' || response?.responseCode === '1000') {
          const apiUsers: ApiUser[] = response.data?.userList || [];
          const transformedUsers = apiUsers.map(transformApiUser);
          setUsers(transformedUsers);
          setUserListCache(transformedUsers, userFilterType);
        } else {
          toast.error(response?.responseMessage || 'Failed to fetch user list');
          setUsers([]);
        }
      } catch (error: any) {
        const errorMessage = error.response?.data?.responseMessage || error.message || 'Failed to fetch user list';
        toast.error(errorMessage);
        setUsers([]);
      } finally {
        setLoading(false);
      }
    };

    fetchUserList();
  }, [clearUserListCache, setUserListCache, userFilterType]);

  useEffect(() => {
    const username = searchParams.get('username');
    if (username) {
      setSearchTerm(username);
    }
  }, [searchParams]);

  // Clear cache when UserList UI tab is closed
  useEffect(() => {
    return () => {
      // Check if UserList tab still exists in the tabs array
      const userListTabExists = tabs.some(tab => tab.path === '/dashboard/user-list');

      if (!userListTabExists) {
        clearUserListCache();
      }
    };
  }, [clearUserListCache, tabs]);

  // Close action menu when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      setOpenActionMenu(null);
      setActionMenuPosition(null);
      setActionMenuUserId(null);
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // Close action menu when table scrolls
  useEffect(() => {
    const handleTableScroll = (e: Event) => {
      if (openActionMenu) {
        setOpenActionMenu(null);
        setActionMenuPosition(null);
        setActionMenuUserId(null);
      }
    };
    
    const tableContainer = document.querySelector('.overflow-y-auto');
    if (tableContainer) {
      tableContainer.addEventListener('scroll', handleTableScroll);
      return () => tableContainer.removeEventListener('scroll', handleTableScroll);
    }
  }, [openActionMenu]);

  // Handle Escape key to close modals
  useEffect(() => {
    const handleEscapeKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSharingModal) {
          setShowSharingModal(false);
          setSelectedUserForSharingDetails(null);
        } else if (showPasswordModal) {
          setShowPasswordModal(false);
          setSelectedUserForPasswordChange(null);
        } else if (showInvestorPasswordModal) {
          setShowInvestorPasswordModal(false);
          setSelectedUserForInvestorPassword(null);
        } else if (showAddCreditsModal) {
          setShowAddCreditsModal(false);
          setSelectedUserForAddCredits(null);
        } else if (showIntradaySquareOffModal) {
          setShowIntradaySquareOffModal(false);
          setSelectedUserForIntradaySquareOff(null);

        }
        else if (showCarryForwardMarginModal) { // Add this block
          setShowCarryForwardMarginModal(false);
          setSelectedUserForCarryForwardMargin(null);
        }
        else if (showMarketTradeRightsModal) {
          setShowMarketTradeRightsModal(false);
          setSelectedUserForMarketTradeRights(null);
        }
        else if (showAdminRightsModal) {
          setShowAdminRightsModal(false);
          setSelectedUserForAdminRights(null);
        }
        else if (showAccountLimitModal) {
          setShowAccountLimitModal(false);
          setSelectedUserForAccountLimit(null);
        }
      }
    };

    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, [showSharingModal, showPasswordModal, showInvestorPasswordModal, showAddCreditsModal, showIntradaySquareOffModal, showMarketTradeRightsModal, showAdminRightsModal, showAccountLimitModal]);

  const filteredUsers = users.filter(user => {
    // Apply search term filter - Search only in username
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch = user.username.toLowerCase().includes(searchLower);
      if (!matchesSearch) return false;
    }

    // Apply user type filter
    if (filterUserType !== 'All' && user.type !== filterUserType) {
      return false;
    }

    // Apply status filter
    if (filterStatus !== 'All') {
      if (filterStatus === 'Active' && !user.isActive) return false;
      if (filterStatus === 'Inactive' && user.isActive) return false;
    }

    return true;
  });

  const displayUsers = filteredUsers;

  // Sorting hook
  const { sortColumn, sortDirection, handleSort, sortedData: sortedUsers, getSortIcon } = useSorting({ data: filteredUsers });

  const handleToggle = useCallback(async (userId: string, field: 'bet' | 'closeOut' | 'margin' | 'status' | 'creditLimit' | 'creditBasedMargin' | 'deleteTrade' | 'freshStopLoss') => {
    try {
      // Map field names to API type values
      const fieldToApiType: Record<string, string> = {
        'bet': 'bet',
        'closeOut': 'closeOnly',
        'freshStopLoss': 'freshStopLoss',
        'margin': 'marginSquareOff',
        'status': 'status',
        'creditLimit': 'creditLimit',
        'creditBasedMargin': 'creditBasedMargin'
      };

      // Map field names to display names
      const fieldToDisplayName: Record<string, string> = {
        'bet': 'Bet',
        'closeOut': 'Close',
        'margin': 'Margin',
        'status': 'Status',
        'freshStopLoss': 'Fresh Stop Loss',
        'creditLimit': 'Credit Limit',
        'creditBasedMargin': 'CBM'
      };

      const apiType = fieldToApiType[field];
      const displayName = fieldToDisplayName[field];
      const user = users.find(u => u.id === userId);
      if (!user) return;

      const currentValue = user[field];
      const newValue = !currentValue;

      // Get logged-in user ID from localStorage
      const userDataStr = localStorage.getItem('userData');
      const userData = userDataStr ? JSON.parse(userDataStr) : null;
      const loggedInUserId = userData?.userId || 2;

      const response = await userManagementService.toggleUserSettings({
        userId: loggedInUserId,
        requestTimestamp: Date.now().toString(),
        data: {
          userId: Number(userId),
          type: apiType,
          value: newValue,
        },
      });

      if (response?.responseCode === '0' || response?.responseCode === '1000') {
        const statusText = newValue ? 'enabled' : 'disabled';
        const successMsg = `${user.username}: ${displayName} has been successfully ${statusText}`;
        toast.success(successMsg);

        // Update local state
        setUsers(prevUsers =>
          prevUsers.map(u =>
            u.id === userId
              ? { ...u, [field]: newValue }
              : u
          )
        );

        // Refetch user list to get updated data
        await refetchUserList();
      } else {
        const errorMsg = response?.responseMessage || 'Failed to update setting';
        toast.error(errorMsg);
      }
    } catch (error: any) {
      const errorMsg = error.response?.data?.responseMessage || error.message || 'Failed to update setting';
      toast.error(errorMsg);
    }
  }, [users]);

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'Master': return 'bg-gradient-to-r from-orange-500 to-red-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-md';
      case 'Client': return 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-md';
      case 'Admin': return 'bg-gradient-to-r from-purple-500 to-pink-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-md';
      default: return 'bg-gradient-to-r from-gray-400 to-gray-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-md';
    }
  };

  const getBalanceColor = (balance: number) => {
    if (balance > 0) return 'text-emerald-500 font-bold text-lg';
    if (balance < 0) return 'text-red-500 font-bold text-lg';
    return 'text-gray-500 font-semibold';
  };

  const ToggleSwitch = ({ enabled, onClick, size = 'sm', disabled = false }: { enabled: boolean; onClick: () => void; size?: 'xs' | 'sm'; disabled?: boolean }) => {
    const sizeClasses = size === 'xs' ? 'w-8 h-5' : 'w-10 h-6';
    const dotClasses = size === 'xs' ? 'w-3 h-3' : 'w-4 h-4';

    return (
      <div
        onClick={disabled ? undefined : onClick}
        className={`${sizeClasses} ${disabled
          ? 'bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-800 opacity-50 cursor-not-allowed'
          : enabled
            ? 'bg-gradient-to-r from-emerald-400 to-emerald-600 shadow-lg shadow-emerald-500/25 cursor-pointer hover:scale-105'
            : 'bg-gradient-to-r from-gray-300 to-gray-400 dark:from-gray-600 dark:to-gray-700 cursor-pointer hover:scale-105'
          } rounded-full flex items-center transition-all duration-300`}
      >
        <div
          className={`${dotClasses} bg-white rounded-full transform transition-all duration-300 ml-0.5 shadow-md ${enabled ? 'translate-x-3.5' : 'translate-x-0'
            }`}
        ></div>
      </div>
    );
  };

  const renderUserListContent = () => (
    <FilterLayout
      storageKey="userList:showFilters"
      filterWidthClass="lg:w-[16%]"
      filters={
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs text-slate-600 dark:text-slate-300 block font-medium">Search :</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Username, name, IP..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-8 py-2.5 w-full bg-white/70 dark:bg-slate-700/50 border border-slate-200/50 dark:border-slate-600/50 rounded-lg text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500/60 transition-all backdrop-blur-sm"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-slate-600 dark:text-slate-300 block font-medium">Type :</label>
            <select
              value={userFilterType}
              onChange={(e) => setUserFilterType(e.target.value as 'OWN' | 'ALL')}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200/50 dark:border-slate-600/50 text-sm bg-white/70 dark:bg-slate-700/50 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500/60 transition-all backdrop-blur-sm"
            >
              <option value="OWN">OWN</option>
              <option value="ALL">ALL</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-slate-600 dark:text-slate-300 block font-medium">User Type :</label>
            <select
              value={filterUserType}
              onChange={(e) => setFilterUserType(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200/50 dark:border-slate-600/50 text-sm bg-white/70 dark:bg-slate-700/50 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500/60 transition-all backdrop-blur-sm"
            >
              <option value="All">All Types</option>
              <option value="Master">Master</option>
              <option value="Client">Client</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-slate-600 dark:text-slate-300 block font-medium">Status :</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200/50 dark:border-slate-600/50 text-sm bg-white/70 dark:bg-slate-700/50 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500/60 transition-all backdrop-blur-sm"
            >
              <option value="All">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          {/* <div className="pt-3 space-y-2">
            <button 
              onClick={() => {
                addTab({
                  title: 'Create User',
                  path: '/dashboard/create-user',
                  icon: Plus
                })
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 text-sm font-semibold shadow-md hover:shadow-lg"
            >
              <Plus className="w-4 h-4" />
              Add User
            </button>
          </div> */}
        </div>
      }
    >
      {/* Right side - Table */}
      <div className="flex flex-col overflow-hidden flex-1">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-3 text-slate-600 dark:text-slate-400">Loading users...</p>
            </div>
          </div>
        ) : displayUsers.length === 0 ? (
          <div className="flex items-center justify-center py-12 bg-white/50 dark:bg-slate-800/50 rounded-xl border border-gray-200/50 dark:border-slate-700/50">
            <div className="text-center">
              <User className="w-12 h-12 mx-auto text-gray-300 dark:text-slate-600 mb-2" />
              <p className="text-slate-600 dark:text-slate-400">No users found</p>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-x-auto overflow-y-auto min-h-0 bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
            <div className="sticky top-0 z-20 px-4 py-2 bg-white/40 dark:bg-slate-800/40 backdrop-blur border-b border-gray-200/50 dark:border-slate-700/50 flex items-center justify-end">
              <span className="text-sm font-semibold text-gray-600 dark:text-gray-400 bg-blue-100 dark:bg-blue-900/30 px-3 py-2 rounded">Total: {displayUsers.length}</span>
            </div>
            {/* Single Table with Sticky Header */}
            <table className="w-full table-fixed border-collapse bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 border-none">
              <colgroup>
                <col style={{ width: '100px' }} />
                <col style={{ width: '140px' }} />
                <col style={{ width: '140px' }} />
                <col style={{ width: '90px' }} />
                <col style={{ width: '100px' }} />
                <col style={{ width: '90px' }} />
                <col style={{ width: '100px' }} />
                <col style={{ width: '90px' }} />
                <col style={{ width: '60px' }} />
                <col style={{ width: '70px' }} />
                <col style={{ width: '70px' }} />
                <col style={{ width: '70px' }} />
                <col style={{ width: '70px' }} />
                <col style={{ width: '150px' }} />
                <col style={{ width: '140px' }} />
                <col style={{ width: '160px' }} />
                <col style={{ width: '150px' }} />
              </colgroup>
              <thead>
                <tr className="bg-gradient-to-r from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 sticky top-0 z-10 border-none">
                  {/* <th className="px-2 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 sticky left-0 bg-slate-50 dark:bg-slate-900 z-10">Actions</th> */}
                  <th className="pl-12 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 sticky left-0 bg-slate-50 dark:bg-slate-900 z-10">
                    Actions
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 sticky left-[100px] bg-slate-50 dark:bg-slate-900 z-9 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition" onClick={() => handleSort('username')}>
                    <div className="flex items-center gap-2">Username {getSortIcon('username')}</div>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition" onClick={() => handleSort('name')}>
                    <div className="flex items-center gap-2">Name {getSortIcon('name')}</div>
                  </th>
                  <th className="px-2 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition" onClick={() => handleSort('type')}>
                    <div className="flex items-center justify-center gap-2">Type {getSortIcon('type')}</div>
                  </th>
                  <th className="px-2 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition" onClick={() => handleSort('parent')}>
                    <div className="flex items-center justify-center gap-2">Parent {getSortIcon('parent')}</div>
                  </th>
                  <th className="px-2 py-3 text-right text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition" onClick={() => handleSort('credits')}>
                    <div className="flex items-center justify-end gap-2">Credits {getSortIcon('credits')}</div>
                  </th>
                  <th className="px-2 py-3 text-right text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition" onClick={() => handleSort('balance')}>
                    <div className="flex items-center justify-end gap-2">Balance {getSortIcon('balance')}</div>
                  </th>
                  <th className="px-2 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition" onClick={() => handleSort('sharingPercentage')}>
                    <div className="flex items-center justify-center gap-2">Sharing% {getSortIcon('sharingPercentage')}</div>
                  </th>
                  <th className="px-2 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-200">Bet</th>
                  <th className="px-2 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-200">Close</th>
                  <th className="px-2 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-200">Margin</th>
                  <th className="px-2 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-200">Status</th>
                  <th className="px-2 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-200">CBM</th>
                  <th className="px-2 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition" onClick={() => handleSort('createdDate')}>
                    <div className="flex items-center gap-2">Created {getSortIcon('createdDate')}</div>
                  </th>
                  <th className="px-2 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition" onClick={() => handleSort('ipAddress')}>
                    <div className="flex items-center justify-center gap-2">IP Address {getSortIcon('ipAddress')}</div>
                  </th>
                  <th className="px-2 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition" onClick={() => handleSort('deviceId')}>
                    <div className="flex items-center justify-center gap-2">Device ID {getSortIcon('deviceId')}</div>
                  </th>
                  <th className="px-2 py-3 text-right text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition" onClick={() => handleSort('lastLogin')}>
                    <div className="flex items-center justify-end gap-2">Last Login {getSortIcon('lastLogin')}</div>
                  </th>
                </tr>
              </thead>
              <tbody className="">
                {sortedUsers.map((user, idx) => (
                  <tr
                    key={user.id}
                    className="hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 dark:hover:from-slate-700/50 dark:hover:to-slate-600/50 transition-all duration-200 h-12"
                  >
                    <td className="px-2 py-2 text-center sticky left-0 bg-slate-50 dark:bg-slate-900 z-10">
                      {/* <div className="flex items-center justify-center gap-1"> */}
                        <div className="flex items-center justify-start gap-3">
                        <button
                          onClick={async (e) => {
                            e.preventDefault();
                            e.stopPropagation();

                            try {
                              const editPath = `/dashboard/create-user?mode=edit&userId=${user.id}`;

                              // Close all existing edit tabs first
                              const editTabsToClose = tabs.filter(tab => tab.path.includes('/dashboard/create-user?mode=edit'));
                              editTabsToClose.forEach(tab => removeTab(tab.id));

                              // Fetch user details
                              const apiResponse = await userManagementService.fetchUserDetails(Number(user.id));
                              const apiData = apiResponse?.data || {};

                              // Flatten API response for edit form
                              const editingUserData = {
                                userId: apiData.userProfile?.userId,
                                username: apiData.userProfile?.username || apiData.userInfo?.username,
                                roleId: apiData.userProfile?.roleId,
                                balance: apiData.userProfile?.balance,
                                credit: apiData.userProfile?.credits,
                                name: apiData.userInfo?.name,
                                remark: apiData.userInfo?.remarks,
                                createdAt: apiData.userInfo?.createdAt,
                                lastLoginDate: apiData.userInfo?.lastLoginDate,
                                ipAddress: apiData.userInfo?.ipAddress,
                                exchanges: apiData.userInfo?.exchanges,
                                allowedExchanges: apiData.userInfo?.allowedExchanges,
                                highLowTradeLimit: apiData.userInfo?.highLowTradeLimit,
                                pnlSharing: apiData.userInfo?.pnlSharing,
                                brkSharing: apiData.userInfo?.brkSharing,
                                addMaster: apiData.userInfo?.addMaster,
                                settings: apiData.userSettings?.settings,
                                menus: apiData.userSettings?.menus,
                              };

                              addTab({
                                title: `Edit ${user.username}`,
                                path: editPath,
                                icon: Edit,
                                cacheData: {
                                  formData: {
                                    isEditing: true,
                                    editingUserId: user.id,
                                    editingUsername: user.username,
                                    editingUserData
                                  }
                                }
                              });

                              navigateWithScrollToTop(navigate, editPath);
                            } catch (err) {
                              console.error('Error in edit handler:', err);
                              toast.error('Error fetching user details.');
                            }
                          }}
                          className="inline-flex items-center justify-center p-2 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-all duration-200">
                          <Edit className="w-4 h-4" />
                        </button>

                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                              if (openActionMenu === user.id) {
                                setOpenActionMenu(null);
                                setActionMenuPosition(null);
                                setActionMenuUserId(null);
                              } else {
                                setActionMenuUserId(user.id);
                                // Use getBoundingClientRect for fixed positioning
                                setActionMenuPosition({ 
                                  x: rect.right, 
                                  y: rect.bottom 
                                });
                                setOpenActionMenu(user.id);
                              }
                            }}
                            className="inline-flex items-center justify-center p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-all duration-200">
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2 sticky left-[100px] bg-slate-50 dark:bg-slate-900 z-8">
                      <div className="flex items-center gap-2 cursor-pointer" onClick={() => setSelectedUser(user)}>
                        <span className="font-semibold text-slate-800 dark:text-white text-sm truncate hover:text-blue-600 dark:hover:text-blue-400 transition-colors">{user.username}</span>
                        {user.rental && (
                          <div className="w-5 h-5 bg-orange-500 rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold" title="Rental User">R</div>
                        )}
                        <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse flex-shrink-0"></div>
                      </div>
                    </td>
                    <td className="px-4 py-2">
                      <span className="text-slate-700 dark:text-slate-300 text-sm truncate">{user.name}</span>
                    </td>
                    <td className="px-2 py-2 text-center">
                      <span className={`${getTypeColor(user.type)} text-xs px-2 py-1 inline-block`}>{user.type}</span>
                    </td>
                    <td className="px-2 py-2">
                      <span className="text-slate-500 dark:text-slate-400 text-xs bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded text-center block truncate">{user.parent}</span>
                    </td>
                    <td className="px-2 py-2 text-right">
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedUserForAddCredits(user);
                          setShowAddCreditsModal(true);
                          setCreditTransType('Credit');
                          setCreditAmount('');
                          setCreditNote('');
                          setCreditError('');
                        }}
                        className="font-semibold text-slate-800 dark:text-white text-sm cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 hover:underline transition-colors"
                      >
                        {user.credit != null ? user.credit.toLocaleString() : '-'}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right">
                      <span className={`${getBalanceColor(user.balance)} text-sm font-semibold`}>{user.balance != null ? user.balance.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 }) : '-'}</span>
                    </td>
                    <td className="px-2 py-2 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <span className="text-slate-700 dark:text-slate-300 font-semibold text-sm">{user.sharing !== null && user.sharing !== undefined ? user.sharing.toFixed(1) : '0.0'}%</span>
                        <div className="w-8 h-1.5 bg-gray-200 dark:bg-slate-600 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-purple-400 to-pink-400 rounded-full" style={{ width: `${user.sharing || 0}%` }}></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2 py-2 text-center">
                      <ToggleSwitch enabled={user.bet} onClick={() => handleToggle(user.id, 'bet')} size="xs" disabled={!user.betEnabled} />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <ToggleSwitch enabled={user.closeOut} onClick={() => handleToggle(user.id, 'closeOut')} size="xs" disabled={!user.closeOutEnabled} />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <ToggleSwitch enabled={user.margin} onClick={() => handleToggle(user.id, 'margin')} size="xs" disabled={!user.marginEnabled} />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <ToggleSwitch enabled={user.status} onClick={() => handleToggle(user.id, 'status')} size="xs" disabled={!user.statusEnabled} />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <ToggleSwitch enabled={user.creditBasedMargin} onClick={() => handleToggle(user.id, 'creditBasedMargin')} size="xs" disabled={!user.creditBasedMarginEnabled} />
                    </td>
                    <td className="px-2 py-2">
                      <span className="text-slate-600 dark:text-slate-300 text-xs whitespace-nowrap">{user.createdDate}</span>
                    </td>
                    <td className="px-2 py-2">
                      <div className="bg-blue-50 dark:bg-blue-900/20 px-2 py-1 rounded text-center">
                        <span className="text-blue-700 dark:text-blue-300 text-xs font-mono block truncate">{user.ipAddress}</span>
                      </div>
                    </td>
                    <td className="px-2 py-2">
                      <div className="bg-purple-50 dark:bg-purple-900/20 px-2 py-1 rounded text-center">
                        <span className="text-purple-700 dark:text-purple-300 text-xs font-mono block truncate" title={user.deviceId}>
                          {user.deviceId.length > 15 ? `${user.deviceId.substring(0, 15)}...` : user.deviceId}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 py-2">
                      <span className="text-emerald-700 dark:text-emerald-300 text-xs whitespace-nowrap">{user.lastLogin}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </FilterLayout>
  );

  return (
    <>
      <div className="h-full flex flex-col overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
        {renderUserListContent()}
      </div>

      <UserDetailsModal
        user={selectedUser}
        onClose={() => setSelectedUser(null)}
        onToggle={handleToggle}
      />

      {/* Change Password Modal */}
      {showPasswordModal && selectedUserForPasswordChange && createPortal(
        <div
          className="fixed inset-0 flex items-center justify-center p-3 bg-black/70 backdrop-blur-md z-50 animate-fadeIn"
          style={{ zIndex: 99999 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setShowPasswordModal(false);
            }
          }}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl flex flex-col border border-gray-200/50 dark:border-slate-700/50 overflow-hidden transform transition-all duration-300 animate-slideUp"
            style={{ width: '98vw', height: '96vh', maxWidth: '600px' }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="relative bg-gradient-to-r from-purple-600 via-pink-600 to-red-600 px-6 py-3 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-xl border border-white/30 shadow-lg">
                  <User className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Change Password</h2>
                  <p className="text-pink-100 text-xs">
                    User: {selectedUserForPasswordChange.username}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPasswordModal(false)}
                className="w-9 h-9 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition-all duration-200 backdrop-blur-xl border border-white/30 hover:rotate-90 transform group"
              >
                <X className="w-5 h-5 text-white group-hover:scale-110 transition-transform" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-50 via-purple-50/30 to-pink-50/30 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
              <ChangePassword
                user={selectedUserForPasswordChange}
                userDetails={selectedUserForPasswordChange}
                onClose={() => setShowPasswordModal(false)}
                onRefresh={async () => {
                  await refetchUserList();
                  setShowPasswordModal(false);
                }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Investor Password Modal */}
      {showInvestorPasswordModal && selectedUserForInvestorPassword && createPortal(
        <div
          className="fixed inset-0 flex items-center justify-center p-3 bg-black/70 backdrop-blur-md z-50 animate-fadeIn"
          style={{ zIndex: 99999 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setShowInvestorPasswordModal(false);
            }
          }}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl flex flex-col border border-gray-200/50 dark:border-slate-700/50 overflow-hidden transform transition-all duration-300 animate-slideUp"
            style={{ width: '98vw', height: '96vh', maxWidth: '600px' }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="relative bg-gradient-to-r from-purple-600 via-pink-600 to-red-600 px-6 py-3 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-xl border border-white/30 shadow-lg">
                  <User className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Change Investor Password</h2>
                  <p className="text-pink-100 text-xs">
                    User: {selectedUserForInvestorPassword.username}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowInvestorPasswordModal(false)}
                className="w-9 h-9 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition-all duration-200 backdrop-blur-xl border border-white/30 hover:rotate-90 transform group"
              >
                <X className="w-5 h-5 text-white group-hover:scale-110 transition-transform" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-50 via-purple-50/30 to-pink-50/30 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
              <ChangePassword
                user={selectedUserForInvestorPassword}
                userDetails={selectedUserForInvestorPassword}
                isInvestor={true}
                onClose={() => setShowInvestorPasswordModal(false)}
                onRefresh={async () => {
                  await refetchUserList();
                  setShowInvestorPasswordModal(false);
                }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Sharing Details Modal */}
      {showSharingModal && selectedUserForSharingDetails && createPortal(
        <div
          className="fixed inset-0 flex items-center justify-center p-3 bg-black/70 backdrop-blur-md z-50 animate-fadeIn"
          style={{ zIndex: 99999 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setShowSharingModal(false);
            }
          }}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl flex flex-col border border-gray-200/50 dark:border-slate-700/50 overflow-hidden transform transition-all duration-300 animate-slideUp"
            style={{ width: '98vw', height: '96vh', maxWidth: '900px' }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="relative bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 px-6 py-3 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-xl border border-white/30 shadow-lg">
                  <User className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Sharing Details</h2>
                  <p className="text-cyan-100 text-xs">
                    User: {selectedUserForSharingDetails.username}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSharingModal(false)}
                className="w-9 h-9 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition-all duration-200 backdrop-blur-xl border border-white/30 hover:rotate-90 transform group"
              >
                <X className="w-5 h-5 text-white group-hover:scale-110 transition-transform" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-50 via-blue-50/30 to-cyan-50/30 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
              <SharingDetails
                user={selectedUserForSharingDetails}
                userDetails={selectedUserForSharingDetails}
                onClose={() => setShowSharingModal(false)}
                onRefresh={async () => {
                  await refetchUserList();
                  setShowSharingModal(false);
                }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Add Credits Modal */}
      {showAddCreditsModal && selectedUserForAddCredits && createPortal(
        <div
          className="fixed inset-0 flex items-center justify-center p-3 bg-black/70 backdrop-blur-md z-50 animate-fadeIn"
          style={{ zIndex: 99999 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setShowAddCreditsModal(false);
            }
          }}
        >
          <div
            className="bg-gradient-to-br from-white via-emerald-50/30 to-teal-50/50 dark:from-slate-800 dark:via-slate-800/95 dark:to-slate-900 rounded-2xl shadow-2xl flex flex-col border border-gray-200/50 dark:border-slate-700/50 overflow-hidden transform transition-all duration-300 animate-slideUp"
            style={{ width: '90vw', height: 'auto', maxWidth: '550px', maxHeight: '85vh' }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="relative bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 px-5 py-4 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-xl border border-white/30 shadow-lg">
                  <User className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">Credit/Debit Entry</h2>
                  <p className="text-emerald-100 text-xs">
                    {selectedUserForAddCredits.username}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAddCreditsModal(false)}
                className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition-all duration-200 backdrop-blur-xl border border-white/30 hover:rotate-90 transform group"
              >
                <X className="w-4 h-4 text-white group-hover:scale-110 transition-transform" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-6">
              <div className="space-y-5">
                {/* Credit/Debit Radio Buttons */}
                <div className="flex items-center justify-center gap-6 bg-white/80 dark:bg-slate-700/50 p-3 rounded-xl">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input
                      type="radio"
                      checked={creditTransType === 'Credit'}
                      onChange={() => setCreditTransType('Credit')}
                      className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-sm font-semibold text-gray-700 dark:text-gray-200 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">Credit (Add Fund)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input
                      type="radio"
                      checked={creditTransType === 'Debit'}
                      onChange={() => setCreditTransType('Debit')}
                      className="w-4 h-4 text-red-600 focus:ring-red-500"
                    />
                    <span className="text-sm font-semibold text-gray-700 dark:text-gray-200 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">Debit (Withdrawal)</span>
                  </label>
                </div>

                {/* Amount Input */}
                <div className="bg-white/80 dark:bg-slate-700/50 p-4 rounded-xl">
                  <label className="block text-center text-sm font-bold mb-3 text-gray-700 dark:text-gray-200">Amount</label>
                  <input
                    type="number"
                    value={creditAmount}
                    onChange={(e) => {
                      setCreditAmount(e.target.value);
                      setCreditError('');
                    }}
                     onKeyDown={(e) => {
                                    // 1. Block Keyboard Up and Down arrow keys
                                    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                                      e.preventDefault();
                                    }
                                  }}
                                  onWheel={(e) => {
                                    // 2. Block Mouse wheel / Trackpad scrolling from changing numbers
                                    e.currentTarget.blur();
                                  }}
                    className="w-full px-4 py-3 bg-white dark:bg-slate-800 border-b-2 border-emerald-500 dark:border-emerald-400 focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-300 text-center text-xl font-semibold text-gray-900 dark:text-white rounded-t-lg transition-colors"
                    placeholder="Enter amount..."
                  />
                  <label className="block text-center text-xs text-gray-500 dark:text-gray-400 mt-3 mb-2">Add note</label>
                  <textarea
                    value={creditNote}
                    onChange={(e) => setCreditNote(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:border-emerald-500 dark:focus:border-emerald-400 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition-colors"
                    placeholder="Optional note..."
                  />
                  {!creditAmount && (
                    <p className="text-center text-red-500 dark:text-red-400 text-xs mt-2 font-medium">Please enter Amount</p>
                  )}
                </div>

                {/* User Info */}
                <div className="bg-white/80 dark:bg-slate-700/50 p-4 rounded-xl space-y-4">
                  <div>
                    <p className="text-xs font-bold mb-2 text-gray-600 dark:text-gray-300 text-center">User</p>
                    <p className="text-center text-base font-bold mb-3 text-gray-900 dark:text-white">{selectedUserForAddCredits?.username}</p>
                    <div className="flex justify-around items-center">
                      <div className="text-center">
                        <p className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400">Current</p>
                        <p className="text-base font-bold text-gray-900 dark:text-white">{(selectedUserForAddCredits?.credit || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400">New</p>
                        <p className={`text-base font-bold ${(
                          creditTransType === 'Credit'
                            ? (selectedUserForAddCredits?.credit || 0) + (Number(creditAmount) || 0)
                            : (selectedUserForAddCredits?.credit || 0) - (Number(creditAmount) || 0)
                        ) < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                          {(
                            creditTransType === 'Credit'
                              ? (selectedUserForAddCredits?.credit || 0) + (Number(creditAmount) || 0)
                              : (selectedUserForAddCredits?.credit || 0) - (Number(creditAmount) || 0)
                          ).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Parent User Info */}
                  <div className="border-t border-gray-200 dark:border-slate-600 pt-3">
                    <p className="text-xs font-bold mb-2 text-gray-600 dark:text-gray-300 text-center">Parent User</p>
                    <p className="text-center text-sm font-semibold mb-2 text-gray-800 dark:text-gray-200">{selectedUserForAddCredits?.parentName || 'N/A'}</p>
                    <div className="flex justify-around items-center">
                      <div className="text-center">
                        <p className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400">Current</p>
                        <p className="text-sm font-bold text-gray-900 dark:text-white">
                          {(selectedUserForAddCredits?.parentCredits || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400">New</p>
                        <p className="text-sm font-bold text-gray-900 dark:text-white">
                          {(creditTransType === 'Credit'
                            ? (selectedUserForAddCredits?.parentCredits || 0) - (Number(creditAmount) || 0)
                            : (selectedUserForAddCredits?.parentCredits || 0) + (Number(creditAmount) || 0)
                          ).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  onClick={async () => {
                    const enteredAmount = Number(creditAmount);
                    if (!creditAmount || enteredAmount <= 0) {
                      setCreditError('Please enter Amount');
                      return;
                    }

                    setIsSubmittingCredit(true);
                    setCreditError('');
                    try {
                      const payload = {
                        amount: enteredAmount,
                        userId: Number(selectedUserForAddCredits.id),
                        comments: creditNote || '',
                        type: creditTransType === 'Credit' ? 'CREDIT' as const : 'DEBIT' as const
                      };

                      const res = await userManagementService.manageCredits(payload);
                      const code = String(res?.responseCode ?? res?.data?.responseCode ?? '');
                      const message = res?.responseMessage ?? res?.data?.responseMessage ?? 'Operation completed';

                      if (code === '0' || code === '1000') {
                        toast.success(message);

                        // Refetch user list to get latest data from server
                        await refetchUserList();

                        // Clear form and close modal
                        setCreditAmount('');
                        setCreditNote('');
                        setCreditTransType('Credit');
                        setCreditError('');
                        setShowAddCreditsModal(false);
                      } else {
                        setCreditError(message);
                        toast.error(message);
                      }
                    } catch (err: any) {
                      const errorMsg = err?.response?.data?.responseMessage || 'Failed to process request';
                      setCreditError(errorMsg);
                      toast.error(errorMsg);
                    } finally {
                      setIsSubmittingCredit(false);
                    }
                  }}
                  disabled={!creditAmount || Number(creditAmount) <= 0 || isSubmittingCredit}
                  className="w-full py-3 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white font-bold rounded-xl shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-lg transition-all transform hover:scale-[1.02]"
                >
                  {isSubmittingCredit ? 'Submitting...' : 'Submit'}
                </button>

                {/* Error Message */}
                {creditError && (
                  <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 -mt-2">
                    <p className="text-red-600 dark:text-red-400 text-sm font-medium text-center">{creditError}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Intraday SquareOff Modal */}
      {showIntradaySquareOffModal && selectedUserForIntradaySquareOff && (
        <IntradaySquareOffModal
          isOpen={showIntradaySquareOffModal}
          user={selectedUserForIntradaySquareOff}
          onClose={() => {
            setShowIntradaySquareOffModal(false);
            setSelectedUserForIntradaySquareOff(null);
          }}
        />
      )}

      {/* Carry Forward Margin Modal */}
      {showCarryForwardMarginModal && selectedUserForCarryForwardMargin && (
        <CarryForwardMarginModal
          isOpen={showCarryForwardMarginModal}
          user={selectedUserForCarryForwardMargin}
          onClose={() => {
            setShowCarryForwardMarginModal(false);
            setSelectedUserForCarryForwardMargin(null);
          }}
        />
      )}

      {/* Market Trade Rights Modal */}
      {showMarketTradeRightsModal && selectedUserForMarketTradeRights && (
        <MarketTradeRightsModal
          isOpen={showMarketTradeRightsModal}
          user={selectedUserForMarketTradeRights}
          onClose={() => {
            setShowMarketTradeRightsModal(false);
            setSelectedUserForMarketTradeRights(null);
          }}
          onSave={async () => {
            await refetchUserList();
          }}
        />
      )}

      {/* Admin Rights Modal */}
      {showAdminRightsModal && selectedUserForAdminRights && (
        <AdminRightsModal
          isOpen={showAdminRightsModal}
          user={selectedUserForAdminRights}
          onClose={() => {
            setShowAdminRightsModal(false);
            setSelectedUserForAdminRights(null);
          }}
          onSave={async () => {
            await refetchUserList();
          }}
        />
      )}

      {/* Margin square off Modal */}
      {showMarginModal && selectedUserForMargin && (
        <MarginSquareOffModal
          isOpen={showMarginModal}
          user={selectedUserForMargin}
          onClose={() => {
            setShowMarginModal(false);
            setSelectedUserForMargin(null);
          }}
        />
      )}

      {/* Trade Duration Rank Modal */}

      {showDurationModal && selectedUserForDuration && (
        <TradeDurationRankModal
          isOpen={showDurationModal}
          user={selectedUserForDuration}
          onClose={() => {
            setShowDurationModal(false);
            setSelectedUserForDuration(null);
          }}
        />
      )}

      {/* Exchangewise Lot Limit Modal */}
      {showExchangewiseLotLimitModal && selectedUserForExchangewiseLotLimit && (
        <ExchangewiseLotLimitModal
          isOpen={showExchangewiseLotLimitModal}
          user={selectedUserForExchangewiseLotLimit}
          onClose={() => {
            setShowExchangewiseLotLimitModal(false);
            setSelectedUserForExchangewiseLotLimit(null);
          }}
        />
      )}

      {/* Account Limit Modal */}
      {showAccountLimitModal && selectedUserForAccountLimit && createPortal(
        <div
          className="fixed inset-0 flex items-center justify-center p-3 bg-black/70 backdrop-blur-md z-50 animate-fadeIn"
          style={{ zIndex: 99999 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setShowAccountLimitModal(false);
            }
          }}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl flex flex-col border border-gray-200/50 dark:border-slate-700/50 overflow-hidden transform transition-all duration-300 animate-slideUp"
            style={{ width: '98vw', height: '96vh', maxWidth: '1200px' }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="relative bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 px-6 py-3 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-xl border border-white/30 shadow-lg">
                  <User className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Account Limit</h2>
                  <p className="text-cyan-100 text-xs">
                    User: {selectedUserForAccountLimit.username}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAccountLimitModal(false)}
                className="w-9 h-9 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition-all duration-200 backdrop-blur-xl border border-white/30 hover:rotate-90 transform group"
              >
                <X className="w-5 h-5 text-white group-hover:scale-110 transition-transform" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-50 via-blue-50/30 to-cyan-50/30 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
              <AccountLimit
                user={selectedUserForAccountLimit}
                userDetails={selectedUserForAccountLimit}
                onClose={() => setShowAccountLimitModal(false)}
                onRefresh={async () => {
                  setShowAccountLimitModal(false);
                }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Action Menu Portal */}
      {openActionMenu && actionMenuPosition && actionMenuUserId && createPortal(
        <div
          className="fixed bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-2xl z-[99999] overflow-auto max-h-96"
          style={{
            width: '224px',
            left: (() => {
              const menuWidth = 224;
              const gap = 8;
              const padding = 10;
              const buttonRight = actionMenuPosition.x;
              const rightPosition = buttonRight + gap;
              const leftPosition = buttonRight - menuWidth - gap;
              
              // Try to position to the right first
              if (rightPosition + menuWidth + padding <= window.innerWidth) {
                return `${rightPosition}px`;
              }
              // Try to position to the left
              else if (leftPosition >= padding) {
                return `${leftPosition}px`;
              }
              // Fallback: position to the right and let it overflow if needed
              else {
                return `${rightPosition}px`;
              }
            })(),
            top: (() => {
              const buttonY = actionMenuPosition.y;
              const menuHeight = 500; // max height for client users
              const padding = 10;
              const gap = 4; // small gap between button and menu
              const spaceBelow = window.innerHeight - buttonY;
              const spaceAbove = buttonY;

              // Prefer positioning below the button
              if (spaceBelow >= menuHeight + padding) {
                return `${buttonY + gap}px`;
              }
              // If not enough space below, position above
              else if (spaceAbove >= menuHeight + padding) {
                return `${Math.max(padding, buttonY - menuHeight - gap)}px`;
              }
              // If constrained from both sides, position below and let overflow happen
              else {
                return `${buttonY + gap}px`;
              }
            })(),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {(() => {
            const currentUser = users.find(u => u.id === actionMenuUserId);
            const isMaster = currentUser?.type === 'Master';

            return (
              <>
                {/* Common options for all user types */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const user = users.find(u => u.id === actionMenuUserId);
                    if (user) {
                      setSelectedUserForPasswordChange(user);
                      setShowPasswordModal(true);
                    }
                    setOpenActionMenu(null);
                    setActionMenuPosition(null);
                    setActionMenuUserId(null);
                  }}
                  className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2">
                  <span>📝</span> Change Password
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const user = users.find(u => u.id === actionMenuUserId);
                    if (user) {
                      setSelectedUserForInvestorPassword(user);
                      setShowInvestorPasswordModal(true);
                    }
                    setOpenActionMenu(null);
                    setActionMenuPosition(null);
                    setActionMenuUserId(null);
                  }}
                  className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                  <span>📋</span> Investor Password
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const user = users.find(u => u.id === actionMenuUserId);
                    if (user) {
                      setSelectedUserForSharingDetails(user);
                      setShowSharingModal(true);
                    }
                    setOpenActionMenu(null);
                    setActionMenuPosition(null);
                    setActionMenuUserId(null);
                  }}
                  className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                  <span>📊</span> Share Details
                </button>

                {/* Master user options */}
                {isMaster && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const user = users.find(u => u.id === actionMenuUserId);
                        if (user) {
                          setSelectedUserForAddCredits(user);
                          setShowAddCreditsModal(true);
                          setCreditTransType('Credit');
                          setCreditAmount('');
                          setCreditNote('');
                          setCreditError('');
                        }
                        setOpenActionMenu(null);
                        setActionMenuPosition(null);
                        setActionMenuUserId(null);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>💰</span> Add Credit
                    </button>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        const user = users.find(u => u.id === actionMenuUserId);
                        if (user) {
                          setSelectedUserForAccountLimit(user);
                          setShowAccountLimitModal(true);
                        }
                        setOpenActionMenu(null);
                        setActionMenuPosition(null);
                        setActionMenuUserId(null);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>📋</span> Account Limit
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const user = users.find(u => u.id === actionMenuUserId);
                        if (user) {
                          setSelectedUserForCarryForwardMargin(user);
                          setShowCarryForwardMarginModal(true);
                        }
                        setOpenActionMenu(null);
                        setActionMenuPosition(null);
                        setActionMenuUserId(null);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>📈</span> Carry Forward Margin
                    </button>
                    <button className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>📊</span> Exchangewise Interest %
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const user = users.find(u => u.id === actionMenuUserId);
                        if (user) {
                          setSelectedUserForAdminRights(user);
                          setShowAdminRightsModal(true);
                        }
                        setOpenActionMenu(null);
                        setActionMenuPosition(null);
                        setActionMenuUserId(null);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>👤</span> Admin Rights
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const user = users.find(u => u.id === actionMenuUserId);
                        if (user) {
                          setSelectedUserForMarketTradeRights(user);
                          setShowMarketTradeRightsModal(true);
                        }
                        setOpenActionMenu(null);
                        setActionMenuPosition(null);
                        setActionMenuUserId(null);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>📊</span> Market Trade Rights
                    </button>
                  </>
                )}

                {/* Client user options */}
                {!isMaster && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const user = users.find(u => u.id === actionMenuUserId);
                        if (user) {
                          setSelectedUserForMargin(user);
                          setShowMarginModal(true);
                        }
                        setOpenActionMenu(null);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>📊</span> % Margin Square off
                    </button>
                    {/* <button className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>🛑</span> Fresh StopLoss
                    </button> */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const user = users.find(u => u.id === actionMenuUserId);
                        if (user) {
                          setSelectedUserForIntradaySquareOff(user);
                          setShowIntradaySquareOffModal(true);
                        }
                        setOpenActionMenu(null);
                        setActionMenuPosition(null);
                        setActionMenuUserId(null);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>⏱️</span> Intraday SquareOff
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const user = users.find(u => u.id === actionMenuUserId);
                        if (user) {
                          setSelectedUserForExchangewiseLotLimit(user);
                          setShowExchangewiseLotLimitModal(true);
                        }
                        setOpenActionMenu(null);
                        setActionMenuPosition(null);
                        setActionMenuUserId(null);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>🏢</span> Exchangewise Lot Limit
                    </button>
                    <button className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>📋</span> Carry Forward Option
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const user = users.find(u => u.id === actionMenuUserId);
                        if (user) {
                          setSelectedUserForCarryForwardMargin(user);
                          setShowCarryForwardMarginModal(true);
                        }
                        setOpenActionMenu(null);
                        setActionMenuPosition(null);
                        setActionMenuUserId(null);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>📈</span> Carry Forward Margin
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const user = users.find(u => u.id === actionMenuUserId);
                        if (user) {
                          setSelectedUserForDuration(user);
                          setShowDurationModal(true);
                        }
                        setOpenActionMenu(null);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>📊</span> Trading Duration Rank
                    </button>
                    <button className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>💹</span> Exchangewise Interest %
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const user = users.find(u => u.id === actionMenuUserId);
                        if (user) {
                          setSelectedUserForFreshStopLoss(user);
                          setShowFreshStopLossModal(true);
                        }
                        setOpenActionMenu(null);
                        setActionMenuPosition(null);
                        setActionMenuUserId(null);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border-t border-gray-200 dark:border-slate-700">
                      <span>🛑</span> Fresh StopLoss
                    </button>
                  </>
                )}
              </>
            );
          })()}
        </div>,
        document.body
      )}

      {/* Fresh StopLoss Modal */}
      {showFreshStopLossModal && selectedUserForFreshStopLoss && createPortal(
        <div
          className="fixed inset-0 flex items-center justify-center p-3 bg-black/70 backdrop-blur-md z-50 animate-fadeIn"
          style={{ zIndex: 99999 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setShowFreshStopLossModal(false);
            }
          }}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl flex flex-col border border-gray-200/50 dark:border-slate-700/50 overflow-hidden transform transition-all duration-300 animate-slideUp"
            style={{ width: '90vw', maxWidth: '520px', maxHeight: '400px' }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="relative bg-gradient-to-r from-orange-600 via-red-600 to-rose-600 px-4 py-2 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-xl border border-white/30 shadow-lg">
                  <span className="text-sm">🛑</span>
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Fresh StopLoss</h2>
                  <p className="text-orange-100 text-xs leading-none">
                    {selectedUserForFreshStopLoss?.username}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowFreshStopLossModal(false)}
                className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition-all duration-200 backdrop-blur-xl border border-white/30 hover:rotate-90 transform group"
              >
                <X className="w-4 h-4 text-white group-hover:scale-110 transition-transform" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-50 via-orange-50/30 to-rose-50/30 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-3">
              <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-xl p-3 border border-gray-200/50 dark:border-slate-700/50 shadow-lg">
                <p className="text-center text-gray-600 dark:text-gray-400 text-xs font-medium mb-2">
                  Fresh StopLoss for <span className="font-bold text-orange-600 dark:text-orange-400">{selectedUserForFreshStopLoss?.username}</span>
                </p>

                <div className="space-y-2">
                  {/* FSL Toggle */}
                  <div className="bg-gradient-to-r from-orange-50 to-rose-50 dark:from-slate-700/50 dark:to-slate-700/30 rounded-lg p-3 border border-orange-200 dark:border-orange-600/50">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h3 className="text-xs font-bold text-gray-800 dark:text-white mb-0.5">Enable Fresh StopLoss</h3>
                        <p className="text-xs text-gray-600 dark:text-gray-400">Toggle feature for this user</p>
                      </div>
                      <ToggleSwitch
                        enabled={selectedUserForFreshStopLoss.freshStopLoss}
                        size="sm"
                        disabled={!selectedUserForFreshStopLoss.freshStopLossEnabled}
                        onClick={async () => {
                          await handleToggle(selectedUserForFreshStopLoss.id, 'freshStopLoss');
                          setShowFreshStopLossModal(false);
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export default UserList;
