

// --- REUSE LOGIC FROM Positions.tsx ---
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useModalDepth } from '../contexts/ModalContext';
import { Briefcase, Eye, X, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import userManagementService from '../services/userManagementService';
import marketWatchService from '../services/marketWatchService';
import orderService from '../services/orderService';
import FilterLayout from '../components/FilterLayout';
import { useOrderModal } from '../hooks/useOrderModal';
import { useUserDetailsModal } from '../hooks/useUserDetailsModal';
import { useSorting } from '../hooks/useSorting';
import { authFetchPost } from '../utils/authFetch';
import ConfirmAlert from '../components/modals/ConfirmAlert';
import OrderModal from '../components/modals/OrderModal';
import OwnUserPositionModal from './OwnUserPositionModal';
import PositionDetailModal from './PositionDetailModal';
import UserDetailsModal from '../pages/user-management/UserDetailsModal';
import SearchableSelect from '../components/ui/SearchableSelect';
import ConfigManager from '../utils/configManager';
import { API_ENDPOINTS } from '../config/apiConfig';
import { BUY_SELL_DISABLED_MESSAGE } from '../utils/permissionUtils';
import { Trades as TradesPage } from '../pages/trading/Trades';
import { useAppSelector } from '../hooks/reduxHooks';
import { selectMarketTradeRight, selectDeleteTrade } from '../store/selectors/authSelectors';
import { orderUpdateService } from '../services/orderUpdateService';
import CFMarginOnUsers from '../pages/dashboard/CFMarginOnUsers';

interface UserPositionsPanelProps {
  username: string;
  userId?: string | number;
  roleId?: any;
  user?: any;
  depth?: number;
}

const UserPositionsPanel: React.FC<UserPositionsPanelProps> = ({ username, userId, roleId, user, depth = 0 }) => {
  // console.log('user', user?.userSettings?.userInfo)
  // console.log('user', user)

  // Guard: If user is null/undefined, show loading message
  if (!user) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-slate-500 dark:text-slate-400">Loading user details...</p>
      </div>
    );
  }

  // Calculate z-index based on depth prop (if provided) or modal context
  let modalZIndex: number;
  let childModalZIndex: number;

  if (depth > 0) {
    // If depth is provided, calculate z-index from it
    modalZIndex = 10000 + (depth * 5000);
    childModalZIndex = modalZIndex + 1000;
  } else {
    // Otherwise use modal context
    const { getNextZIndex } = useModalDepth();
    modalZIndex = getNextZIndex();
    childModalZIndex = modalZIndex + 1000;
  }

  // Get user details modal hook for opening UserDetailsModal
  const { selectedUser, setSelectedUser, isLoadingUser, handleUserNameClick } = useUserDetailsModal();

  // Log when selectedUser changes
  useEffect(() => {
    console.log("📢 selectedUser state changed in UserPositionsPanel:", {
      selectedUserExists: !!selectedUser,
      username: selectedUser?.username,
      userId: selectedUser?.id,
    });
  }, [selectedUser]);

  // --- State (mostly copied from Positions.tsx) ---
  const [selectedExchange, setSelectedExchange] = useState<string>('All Exchanges');
  const [selectedSymbol, setSelectedSymbol] = useState<string>('');
  const [selectedToken, setSelectedToken] = useState<number | null>(null);
  const [selectedPositions, setSelectedPositions] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [positionData, setPositionData] = useState<any>(null);
  const [filteredPositions, setFilteredPositions] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [exchanges, setExchanges] = useState<any[]>([]);
  const [symbols, setSymbols] = useState<any[]>([]);
  const [liveTicks, setLiveTicks] = useState<Record<number, any>>({});
  const [balanceData, setBalanceData] = useState<any>(null);

  // ✅ Alert modal state for close positions confirmation
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertConfig, setAlertConfig] = useState<{
    title: string;
    message: string | string[];
    confirmText: string;
    onConfirm: () => void | Promise<void>;
  }>({
    title: "",
    message: "",
    confirmText: "Confirm",
    onConfirm: () => {},
  });

  // Own positions modal state
  const [showOwnPositionDetailModal, setShowOwnPositionDetailModal] = useState(false);
  const [ownDetailModalData, setOwnDetailModalData] = useState<any[]>([]);
  const [ownDetailModalExchange, setOwnDetailModalExchange] = useState<string>('All Exchanges');
  const [ownDetailModalSymbol, setOwnDetailModalSymbol] = useState<string>('');
  const [loadingOwnPosition, setLoadingOwnPosition] = useState(false);
  const [selectedOwnPosition, setSelectedOwnPosition] = useState<any>(null);

  // View position modal state
  const [showRowClickModal, setShowRowClickModal] = useState(false);
  const [rowClickModalData, setRowClickModalData] = useState<any>(null);
  const [loadingRowClickModal, setLoadingRowClickModal] = useState(false);
  const [selectedViewPosition, setSelectedViewPosition] = useState<any>(null);
  const [viewModalExchange, setViewModalExchange] = useState<string>('All Exchanges');
  const [viewModalSymbol, setViewModalSymbol] = useState<string>('');

  // Trades modal state
  const [showTradesModal, setShowTradesModal] = useState(false);
  const [tradesModalSymbol, setTradesModalSymbol] = useState<string>('');
  const [tradesModalToken, setTradesModalToken] = useState<number | null>(null);
  const [tradesModalExchange, setTradesModalExchange] = useState<string>('');



  // ✅ Get logged-in user's roleId and manualOrder permission from login response
  const loggedInUserData = localStorage.getItem('userData');
  const loggedInUser = loggedInUserData ? JSON.parse(loggedInUserData) : null;
  const loggedInUserRoleId = loggedInUser?.roleId;

  // ✅ For roleId 1 & 2 (Admin): Always allow manual orders (bypass client setting)
  // ✅ For roleId 3 & 4 (Master/Client): Check manualOrder from login response
  const isManualOrderEnabled = (loggedInUserRoleId === 1 || loggedInUserRoleId === 2) 
    ? true 
    : (loggedInUser?.manualOrder ?? false);

  // Get permissions from Redux
  const hasMarketTradeRights = useAppSelector(selectMarketTradeRight);
  const deleteTradeRight = useAppSelector(selectDeleteTrade);

  const [tab, setTab] = useState<'addOrder' | 'cfMarginSquareOff' | 'none'>(
    isManualOrderEnabled ? 'addOrder' : 'none'
  );

  // ✅ Extract roleId from user.userProfile (already fetched by parent) with fallback to prop roleId
  const displayRoleId = user?.userProfile?.roleId || roleId;
  // console.log('displayRoleId', displayRoleId, username);
  const isClient = Number(displayRoleId) === 4 || displayRoleId === 'Client';
  const feedUnsubscribeRef = useRef<(() => void) | null>(null);
  const selectedFeedUnsubscribeRef = useRef<(() => void) | null>(null);
  const selectedTokenRef = useRef<number | null>(null);
  const subscriptionRef = useRef({ subscribed: false, userId: null as string | null });
  const lastUpdateRef = useRef<number>(0);
  const instrumentConfigRef = useRef<Record<number, any>>({});
  const orderModal = useOrderModal(true);
  const maxAvailableQuantityRef = useRef<number>(999999);

  const handleDragSetup = (e: React.MouseEvent<Element>, type: 'BUY' | 'SELL') => {
    e.preventDefault();
    const targetModalElement = (e.currentTarget as HTMLElement).parentElement as HTMLElement;
    const rect = targetModalElement.getBoundingClientRect();

    orderModal.setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });

    if (type === 'BUY') orderModal.setIsDraggingBuy(true);
    else orderModal.setIsDraggingSell(true);
  };

  // ✅ Add sorting functionality to positions table
  const { sortColumn, sortDirection, handleSort, sortedData, getSortIcon } = useSorting({ 
    data: filteredPositions,
    defaultSortField: 'exchange'
  });

  useEffect(() => {
    setTab(
      isManualOrderEnabled
        ? 'addOrder'
        : 'none'
    );
  }, [isManualOrderEnabled]);

  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (orderModal.isDraggingBuy) {
        orderModal.setBuyModalPosition({
          x: e.clientX - orderModal.dragOffset.x,
          y: e.clientY - orderModal.dragOffset.y
        });
      }
      if (orderModal.isDraggingSell) {
        orderModal.setSellModalPosition({
          x: e.clientX - orderModal.dragOffset.x,
          y: e.clientY - orderModal.dragOffset.y
        });
      }
    };

    const handleGlobalMouseUp = () => {
      orderModal.setIsDraggingBuy(false);
      orderModal.setIsDraggingSell(false);
    };

    if (orderModal.isDraggingBuy || orderModal.isDraggingSell) {
      document.addEventListener('mousemove', handleGlobalMouseMove);
      document.addEventListener('mouseup', handleGlobalMouseUp);
    }
    return () => {
      document.removeEventListener('mousemove', handleGlobalMouseMove);
      document.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [orderModal.isDraggingBuy, orderModal.isDraggingSell, orderModal.dragOffset]);

  useEffect(() => {
    if (orderModal.showBuyOrderModal && orderModal.selectedOrderInstrument && orderModal.buyOrderType === 'MARKET') {
      const liveData = liveTicks[orderModal.selectedOrderInstrument.token];
      if (liveData?.ask) {
        orderModal.setBuyOrderPrice(liveData.ask.toFixed(2));
      }
    }
  }, [liveTicks, orderModal.buyOrderType, orderModal.showBuyOrderModal, orderModal.selectedOrderInstrument]);

  useEffect(() => {
    if (orderModal.showSellOrderModal && orderModal.selectedOrderInstrument && orderModal.sellOrderType === 'MARKET') {
      const liveData = liveTicks[orderModal.selectedOrderInstrument.token];
      if (liveData?.bid) {
        orderModal.setSellOrderPrice(liveData.bid.toFixed(2));
      }
    }
  }, [liveTicks, orderModal.sellOrderType, orderModal.showSellOrderModal, orderModal.selectedOrderInstrument]);

  // --- Fetch users, exchanges, and initial positions; stop polling/socket on tab change or unmount ---
  useEffect(() => {
    let isMounted = true;
    (async () => {
      setLoading(true);
      try {
        const usersResponse = await userManagementService.fetchUserClientsForTrade();
        const exchangesResponse = await userManagementService.fetchExchanges();
        if (!isMounted) return;
        if (usersResponse?.responseCode === '0' && Array.isArray(usersResponse.data)) {
          setUsers([{ id: 0, name: 'All Users' }, ...usersResponse.data]);
        }
        if (Array.isArray(exchangesResponse) && exchangesResponse.length > 0) {
          setExchanges(exchangesResponse);
          setSelectedExchange(exchangesResponse[0].name);
        }

        const fullConfig = ConfigManager.getFullConfig();
        if (fullConfig && fullConfig.instruments) {
          Object.entries(fullConfig.instruments).forEach(([_, instrumentsList]: [string, any]) => {
            if (Array.isArray(instrumentsList)) {
              instrumentsList.forEach((instrument: any) => {
                if (instrument.instrumentToken) instrumentConfigRef.current[instrument.instrumentToken] = instrument;
              });
            }
          });
        }

        // ✅ Always fetch positions regardless of isManualOrderEnabled
        await handleView(
          exchangesResponse?.[0]?.name || 'All Exchanges',
          userId ? [Number(userId)] : []
        );
      } finally {
        setLoading(false);
      }
    })();
    return () => {
      isMounted = false;
      unsubscribeCurrentFeed();
    };
    // eslint-disable-next-line
  }, [userId, tab, isManualOrderEnabled]);

  // --- Fetch symbols when exchange changes ---
  useEffect(() => {
    (async () => {
      try {
        const response = await userManagementService.fetchAllSymbols(selectedExchange, userId ? Number(userId) : undefined);
        if (response?.responseCode === '0' && Array.isArray(response.data)) setSymbols(response.data);
      } catch (e) { console.error(e); }
    })();
  }, [selectedExchange, userId]);

  // ✅ Fetch balance data function (can be called on demand)
  const fetchBalanceData = useCallback(async () => {
    if (!userId) return;
    try {
      const response = await authFetchPost(
        API_ENDPOINTS.USER.PORTAL_BALANCE,
        {
          userId: Number(userId),
          requestTimestamp: "",
          data: ""
        }
      );
      const result = await response.json();
      if (result?.responseCode === '0' && result?.data) {
        setBalanceData(result.data);
      }
    } catch (error) {
      console.error('Error fetching balance:', error);
    }
  }, [userId]);

  // --- Live socket logic (copied from Positions.tsx) ---
  const unsubscribeCurrentFeed = useCallback(() => {
    marketWatchService.stopPositionsPollingLoop();
    if (feedUnsubscribeRef.current) { feedUnsubscribeRef.current(); feedUnsubscribeRef.current = null; }
    if (selectedFeedUnsubscribeRef.current) { selectedFeedUnsubscribeRef.current(); selectedFeedUnsubscribeRef.current = null; }
    if (subscriptionRef.current.subscribed && subscriptionRef.current.userId) {
      const uid = subscriptionRef.current.userId;
      marketWatchService.unsubscribeFromInstruments(uid);
      subscriptionRef.current = { subscribed: false, userId: null };
    }
  }, []);

  const establishStompSubscription = useCallback((userIdStr: string, tokens: string[]) => {
    unsubscribeCurrentFeed();
    marketWatchService.subscribeToInstruments(userIdStr);
    subscriptionRef.current = { subscribed: true, userId: userIdStr };
    marketWatchService.startPositionsPollingLoop(userIdStr, tokens);
    feedUnsubscribeRef.current = marketWatchService.onFeedData((data) => {
      if (!data) return;
      const incomingFeedArray = Array.isArray(data) ? data : [data];
      const feedItems = incomingFeedArray.filter((item) => item && item.insToken != null);
      if (feedItems.length === 0) return;

      setLiveTicks(prev => {
        const nextTicks = { ...prev };
        feedItems.forEach(item => { nextTicks[Number(item.insToken)] = item; });
        return nextTicks;
      });
      const now = Date.now();
      if (now - lastUpdateRef.current < 100) return;
      lastUpdateRef.current = now;
      const feedMap = new Map(feedItems.map(item => [Number(item.insToken), item]));
      setFilteredPositions(prevPositions => {
        return prevPositions.map(pos => {
          const currentToken = Number(pos.token);
          if (!currentToken || !feedMap.has(currentToken)) return pos;
          const tick = feedMap.get(currentToken)!;
          const price = pos.position === 'BUY' ? tick.bid : tick.ask;
          const priceChange = pos.position === 'BUY' ? (price - pos.averagePrice) : (pos.averagePrice - price);
          // ✅ Match Positions.tsx: use netQuantity with fallback to quantity
          const unrealisedPnl = priceChange * Math.abs(pos.netQuantity || pos.quantity);
          const amount = pos.averagePrice * Math.abs(pos.netQuantity || pos.quantity);
          const unrealisedPnlPercentage = amount !== 0 ? (unrealisedPnl * 100) / amount : 0;
          return { ...pos, ltp: price, pnl: unrealisedPnl, pnlPercentage: unrealisedPnlPercentage };
        });
      });
    });
  }, [unsubscribeCurrentFeed, fetchBalanceData]);


  const setupLivePositionFeed = useCallback(async (positionsList: any[]) => {
    // ✅ Always setup live feed regardless of isManualOrderEnabled (needed for CMP updates in old API too)
    if (!userId) return;
    const userIdStr = String(userId);
    const tokens = positionsList.filter(p => p.token).map(p => p.token!.toString());
    if (tokens.length === 0) return;
    if (!marketWatchService.isConnected()) {
      await marketWatchService.connect(() => establishStompSubscription(userIdStr, tokens));
    } else {
      establishStompSubscription(userIdStr, tokens);
    }
  }, [establishStompSubscription, userId, isManualOrderEnabled]);

  // --- Fetch positions using old API for roleId 4 ---
  const fetchOldPositionsAPI = async (ignoreSelectedSymbol = false) => {
    try {
      const result = await userManagementService.getUserPositions(Number(userId));

      if (result?.responseCode === "0" && result?.data?.positionsData) {
        // Transform old API response to PositionData format
        let positions = (result.data.positionsData || []).map((p: any) => ({
          positionId: p.positionId || 0,  // ✅ Use API's positionId (like Positions.tsx)
          positionIds: [p.positionId || 0],  // ✅ Array with API's positionId for closing
          positionDate: null,
          positionDays: 0,
          username: user?.username || "",
          parentUsername: "",
          exchange: p.exchange,
          tradeSymbol: p.tradeSymbol,
          position: p.positionSide === "BUY" ? "BUY" : "SELL",
          quantity: p.lots || 0, // ✅ Use p.lots like Positions.tsx (NOT p.netQuantity)
          averagePrice: p.averagePrice || 0,
          ltp: p.bidAsk || 0,  // ✅ Set initial CMP from API (for old API)
          pnl: p.unrealisedPnl || 0,
          pnlPercentage: 0,
          totalPnl: p.realisedPnl || 0,
          token: p.token,
          userId: Number(userId),
          netQuantity: p.netQuantity, // ✅ Keep netQuantity for P&L calculations
          realisedPnl: p.realisedPnl || 0,
          marginUsed: p.marginUsed || 0,
        }));

        if (selectedSymbol && !ignoreSelectedSymbol)
          positions = positions.filter((p: any) => p.tradeSymbol === selectedSymbol);

        setFilteredPositions(positions);
        if (positions.length > 0) setupLivePositionFeed(positions);
      } else {
        setFilteredPositions([]);
      }
    } catch (error) {
      console.error('Error fetching old positions API:', error);
      setFilteredPositions([]);
    }
  };

  // --- View handler (copied from Positions.tsx, but always uses userId) ---
  const handleView = async (targetExchange?: string, targetUserIds?: number[], ignoreSelectedSymbol = false, targetToken?: number) => {
    const exchange = targetExchange || selectedExchange;
    if (!exchange) return;
    setLoading(true);
    unsubscribeCurrentFeed();
    setSelectedPositions(new Set());
    try {
      // Check roleId - for roleId 4, use old API; otherwise use cumulative API
      // ✅ Use displayRoleId which is extracted from user.userProfile (parent component already fetched it)
      if (Number(displayRoleId) === 4) {
        await fetchOldPositionsAPI(ignoreSelectedSymbol);
      } else {
        const tokenToFetch = targetToken !== undefined ? targetToken : (selectedToken || 0);
        console.log("Fetching positions for User ID:", userId, "Exchange:", exchange, "Token:", tokenToFetch);
        const response = await userManagementService.fetchUserPositionsForExchange(exchange, tokenToFetch, userId ? Number(userId) : 0);
        if (response?.responseCode === '0' && response.data) {
          // Transform cumulative API response
          let positions = (Array.isArray(response.data) ? response.data : response.data.positions || []).map((p: any) => {
            // Get username from users array if available
            const userInfo = Array.isArray(p.users) && p.users.length > 0 ? p.users[0] : {};
            const positionIds = userInfo.positionId || [0];

            return {
              // ✅ Include actual positionId from API to handle multiple positions at same token
              positionId: `${p.exchange}_${p.token}_${positionIds[0] || userInfo.userId || userId}`,
              positionIds: positionIds,
              positionDate: null,
              positionDays: 0,
              username: userInfo.username || user?.username || "",
              parentUsername: "",
              exchange: p.exchange,
              tradeSymbol: p.tradeSymbol,
              position: p.position === "BUY" ? "BUY" : "SELL",
              quantity: p.quantity || 0,
              averagePrice: p.averagePrice || 0,
              ltp: p.ltp || null,
              pnl: p.pnl || 0,
              pnlPercentage: 0,
              totalPnl: p.totalPnl || 0,
              token: p.token,
              userId: Number(userId),
              netQuantity: p.netQuantity,
              realisedPnl: p.realisedPnl || 0,
              marginUsed: p.marginUsed || 0,
            };
          });

          if (selectedSymbol && !ignoreSelectedSymbol) {
            positions = positions.filter((p: any) => p.tradeSymbol === selectedSymbol);
          }

          setFilteredPositions(positions);
          if (positions.length > 0) setupLivePositionFeed(positions);
        } else {
          setFilteredPositions([]);
        }
      }
    } catch (error) {
      console.error('Error fetching positions:', error);
      setFilteredPositions([]);
    } finally {
      setLoading(false);
    }
  };

  // --- Memoized user options for SearchableSelect ---
  const userOptions = useMemo(() => users.map(u => ({ id: u.id, name: u.name })), [users]);

  // Memoize script items to prevent SearchableSelect from re-rendering constantly
  // Also deduplicate by token to avoid React key warnings
  const scriptItems = useMemo(() => {
    const seen = new Set<string | number>();
    return symbols
      .filter(s => {
        if (seen.has(s.token)) return false;
        seen.add(s.token);
        return true;
      })
      .map(s => ({ id: s.token, name: s.tradeSymbol }));
  }, [symbols]);

  // --- Stats ---
  const stats = useMemo(() => {
    const livePnL = filteredPositions.reduce((sum, p) => sum + (p.pnl || 0), 0);
    const balance = balanceData?.balance || 0;
    const brokerage = balanceData?.brokerage || 0;
    const credits = balanceData?.credits || 0;
    const pnl = balanceData?.pnl || 0;
    // ✅ Include credits only for client users (roleId 4), not for master users
    const equity = isClient 
      ? (balanceData?.balance + balanceData?.credits + livePnL)
      : (balanceData?.balance + livePnL);
    return {
      total: filteredPositions.length,
      buy: filteredPositions.filter(p => p.position === 'BUY').length,
      sell: filteredPositions.filter(p => p.position === 'SELL').length,
      totalPnL: livePnL,
      pnl,
      brokerage,
      balance,
      credits,
      equity,
    };
  }, [filteredPositions, balanceData, isClient]);

  // --- Add Order filter fields state ---
  const [buySell, setBuySell] = useState<'Buy' | 'Sell'>('Buy');
  const [orderType, setOrderType] = useState('Market');
  const [qty, setQty] = useState('');
  const [rateBy, setRateBy] = useState('Market Price');
  const [price, setPrice] = useState('');
  const [brokerage, setBrokerage] = useState(true);  // ✅ Brokerage checkbox state (default true)

  // --- Fetch current market price for selected script in filter panel ---
  useEffect(() => {
    if (!selectedToken || rateBy !== 'Market Price' || orderType !== 'Market') return;

    const tick = liveTicks[selectedToken];
    if (!tick) return;

    if (buySell === 'Buy') {
      setPrice(tick.ask?.toFixed(2) || '');
    } else {
      setPrice(tick.bid?.toFixed(2) || '');
    }
  }, [selectedToken, buySell, liveTicks, rateBy]);

  // --- Ensure live quote feed includes the selected script token ---
  useEffect(() => {
    if (!isManualOrderEnabled) return;
    if (!selectedToken || !userId) return;
    const userIdStr = String(userId);
    const tokenString = String(selectedToken);
    let pollingInterval: NodeJS.Timeout | null = null;

    const fetchInstrumentTick = async () => {
      if (!marketWatchService.isConnected()) {
        await marketWatchService.connect(() => {
          marketWatchService.subscribeToInstruments(userIdStr);
          marketWatchService.sendInstrumentsRequestduplicate(userIdStr, [tokenString]);
        });
      } else {
        marketWatchService.subscribeToInstruments(userIdStr);
        marketWatchService.sendInstrumentsRequestduplicate(userIdStr, [tokenString]);
      }
    };

    // Keep a ref to the currently selected token so the feed callback can
    // reference it without needing to re-register on every selection change.
    selectedTokenRef.current = selectedToken;

    // Register a single lightweight feed callback when the heavy positions
    // subscription is not present. The callback consults `selectedTokenRef`
    // to decide whether to update `liveTicks` for the currently selected script.
    if (!subscriptionRef.current.subscribed && !selectedFeedUnsubscribeRef.current) {
      selectedFeedUnsubscribeRef.current = marketWatchService.onFeedData((data) => {
        if (!data) return;
        const incoming = Array.isArray(data) ? data : [data];
        const curToken = selectedTokenRef.current;
        if (!curToken) return;
        const items = incoming.filter((item: any) => item && item.insToken != null && Number(item.insToken) === Number(curToken));
        if (items.length === 0) return;
        setLiveTicks(prev => {
          const next = { ...prev };
          items.forEach((it: any) => { next[Number(it.insToken)] = it; });
          return next;
        });
      });
    }

    const startPolling = async () => {
      await fetchInstrumentTick();
      pollingInterval = setInterval(() => {
        if (marketWatchService.isConnected()) {
          marketWatchService.sendInstrumentsRequestduplicate(userIdStr, [tokenString]);
        }
      }, 1000);
    };

    startPolling().catch(console.error);

    return () => {
      if (pollingInterval) clearInterval(pollingInterval);
    };

  }, [selectedToken, userId, isManualOrderEnabled]);

  // --- Fetch balance data for the selected user (initial load) ---
  useEffect(() => {
    fetchBalanceData();
  }, [userId, fetchBalanceData]);

  // ✅ Refresh balance ONLY when an order is executed (not on every socket update)
  useEffect(() => {
    const unsubscribeOrderUpdates = orderUpdateService.onOrderUpdate((order) => {
      console.log('📊 Order executed, refreshing balance...', order);
      fetchBalanceData();
    });

    return () => {
      unsubscribeOrderUpdates();
    };
  }, [fetchBalanceData]);

  const selectedTick = selectedToken ? liveTicks[selectedToken] : null;
  const buyPriceDisplay = selectedTick?.ask ? Number(selectedTick.ask).toFixed(2) : '--';
  const sellPriceDisplay = selectedTick?.bid ? Number(selectedTick.bid).toFixed(2) : '--';

  const updatePriceFromTick = useCallback(() => {
    if (!selectedToken || !selectedTick) return;
    const nextPrice = buySell === 'Buy' ? selectedTick.ask : selectedTick.bid;
    if (nextPrice != null) {
      setPrice(Number(nextPrice).toFixed(2));
    }
  }, [selectedToken, selectedTick, buySell]);

  const isRateByEnabled = orderType === 'Market';
  const isPriceEditable = orderType !== 'Market' || rateBy === 'Manual Price';

  const resetManualOrderForm = useCallback(() => {
    setSelectedSymbol('');
    setSelectedToken(null);
    setBuySell('Buy');
    setOrderType('Market');
    setQty('');
    setRateBy('Market Price');
    setPrice('');
    setBrokerage(true);  // ✅ Reset brokerage to true
  }, []);

  useEffect(() => {
    if (!selectedToken) return;

    // Only auto-update price from market ticks for Market orders using Market Price.
    // Limit/SL orders should keep the manually entered price instead of reverting to live ticks.
    if (orderType === 'Market' && rateBy === 'Market Price') {
      updatePriceFromTick();
    }
  }, [selectedToken, orderType, rateBy, updatePriceFromTick]);

  const handleOrderTypeChange = (value: string) => {
    setOrderType(value);

    if (value === 'Market') {
      setRateBy('Market Price');
      updatePriceFromTick();
      return;
    }

    setRateBy('Manual Price');
    setPrice('');
  };

  const handleManualOrderSubmit = async () => {
    if (!isClient) {
      toast.error('Manual orders can only be placed for client users (roleId 4)');
      return;
    }

    if (!selectedToken || !selectedSymbol) {
      toast.error('Please select a script first');
      return;
    }

    const quantity = parseInt(qty, 10) || 0;
    if (quantity <= 0) {
      toast.error('Please enter a valid quantity');
      return;
    }

    const symbolItem = symbols.find(s => s.token === selectedToken);
    const config = instrumentConfigRef.current[selectedToken] || symbolItem || {};
    const exchange = config?.exchange || symbolItem?.exchangeName;
    const tradeSymbol = selectedSymbol || symbolItem?.tradeSymbol || symbolItem?.instrumentName || '';

    if (!orderType) {
      toast.error('Please select an order type');
      return;
    }

    const orderTypeCode = orderType === 'Limit' ? 'LIMIT' : orderType === 'SL' ? 'SL' : 'MARKET';

    // If user chose Manual Price, ensure they entered a valid price
    if (rateBy === 'Manual Price') {
      if (!price || parseFloat(price) <= 0) {
        toast.error('Please enter a valid manual price');
        return;
      }
    }

    const marketPrice = buySell === 'Buy' ? selectedTick?.ask : selectedTick?.bid;
    let finalPrice: number | undefined;
    if (rateBy === 'Manual Price') {
      finalPrice = parseFloat(price);
    } else if (orderTypeCode === 'MARKET') {
      finalPrice = marketPrice;
    } else {
      finalPrice = parseFloat(price);
    }

    // If MARKET order and using market price, ensure market price is available
    if (orderTypeCode === 'MARKET' && rateBy === 'Market Price' && (finalPrice == null || finalPrice === 0)) {
      toast.error('Market price is not available for the selected script');
      return;
    }

    // For non-market orders or manual price, ensure finalPrice is valid
    if ((orderTypeCode !== 'MARKET' || rateBy === 'Manual Price') && (finalPrice == null || isNaN(finalPrice) || Number(finalPrice) <= 0)) {
      toast.error('Please enter a valid price');
      return;
    }

    // const submitToast = toast.loading('Placing manual order...');
    const loggedInUserId = Number(JSON.parse(localStorage.getItem('userData') || '{}')?.userId || 0);
    const recipientUserId = Number(userId);
    const isSpecialExchange = ['NSE', 'SGX', 'OTHERS'].includes(exchange);
    const finalQuantity = isSpecialExchange ? 1 : quantity;
    const finalLotValue = isSpecialExchange ? quantity : (config?.lotSize || 100);

    try {
      const response = buySell === 'Buy'
        ? await orderService.placeBuyOrder(
          loggedInUserId,
          recipientUserId,
          exchange,
          tradeSymbol,
          selectedToken,
          finalQuantity,
          Number(finalPrice),
          finalLotValue,
          orderTypeCode as 'MARKET' | 'LIMIT' | 'SL',
          'MANUAL_ORDER',
          brokerage  // ✅ Pass brokerage value
        )
        : await orderService.placeSellOrder(
          loggedInUserId,
          recipientUserId,
          exchange,
          tradeSymbol,
          selectedToken,
          finalQuantity,
          Number(finalPrice),
          finalLotValue,
          orderTypeCode as 'MARKET' | 'LIMIT' | 'SL',
          'MANUAL_ORDER',
          brokerage  // ✅ Pass brokerage value
        );

      if (response?.responseCode === '0') {
        // toast.success(`Manual order placed successfully!`, { id: submitToast });
        await handleView(selectedExchange, userId ? [Number(userId)] : [], true, 0);
        resetManualOrderForm();
      } else {
        toast.error(response?.responseMessage || 'Failed to place manual order');
      }
    } catch (error: any) {
      toast.error(error.message || 'Error placing manual order');
    }
  };

  // --- Add Order filter panel UI (matches screenshot) ---
  const filters = (
    <div className="space-y-4 p-4">
      <div className="grid grid-cols-2 gap-2 mb-2">
        {/* Left Column: Add Order Button (always visible for toggling) */}
        <button
          className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-200 ${tab === 'addOrder' ? 'bg-blue-600 text-white shadow' : 'bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-600'}`}
          onClick={() => setTab('addOrder')}
        >
          Add Order
        </button>

        {/* Right Column: CF Margin Square Off Button (always visible) */}
        <button
          className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-200 ${tab === 'cfMarginSquareOff' ? 'bg-blue-600 text-white shadow' : 'bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-600'}`}
          onClick={() => setTab('cfMarginSquareOff')}
        >
          CF Margin Square Off
        </button>
      </div>


      {isManualOrderEnabled && tab === 'addOrder' && (

        <>



          <div>
            <label className="block text-xs font-semibold mb-1">User :</label>
            <input type="text" value={username} disabled className="w-full px-2 py-1 rounded border border-gray-300 dark:border-slate-600 bg-gray-100 dark:bg-slate-700 text-sm text-slate-800 dark:text-slate-200" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <label className="block text-xs font-semibold flex-1">Script Name :</label>
              {selectedToken && (
                <button
                  onClick={() => {
                    setSelectedSymbol('');
                    setSelectedToken(null);
                  }}
                  className="text-xs px-2 py-0.5 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700 rounded transition"
                >
                  Clear
                </button>
              )}
            </div>
            <SearchableSelect
              label=""
              items={scriptItems}
              selectedId={selectedToken || 0}
              onSelect={(tokenId, symbolName) => {
                if (tokenId === 0) {
                  setSelectedSymbol('');
                  setSelectedToken(null);
                } else {
                  setSelectedSymbol(symbolName);
                  setSelectedToken(Number(tokenId));
                }
              }}
              placeholder="Search script..."
            />
          </div>
          <div className="grid grid-cols-2 gap-2 mb-2">

            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-3 text-center">
              <div className="text-xs uppercase font-semibold text-emerald-700 dark:text-emerald-300">Buy</div>
              <div className="mt-2 text-2xl font-bold text-emerald-800 dark:text-emerald-200">{buyPriceDisplay}</div>
            </div>
            <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-900/20 px-3 py-3 text-center">
              <div className="text-xs uppercase font-semibold text-red-700 dark:text-red-300">Sell</div>
              <div className="mt-2 text-2xl font-bold text-red-800 dark:text-red-200">{sellPriceDisplay}</div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Buy/Sell :</label>
            <select value={buySell} onChange={e => setBuySell(e.target.value as 'Buy' | 'Sell')} className="w-full px-2 py-1 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm">
              <option value="Buy">Buy</option>
              <option value="Sell">Sell</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Order Type :</label>
            <select value={orderType} onChange={e => handleOrderTypeChange(e.target.value)} className="w-full px-2 py-1 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm">
              <option value="Market">Market</option>
              <option value="Limit">Limit</option>
              <option value="SL">Stop Loss</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Qty :</label>
            <input type="number" value={qty} onChange={e => setQty(e.target.value)} className="w-full px-2 py-1 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Rate By :</label>
            <select
              value={rateBy}
              disabled={!isRateByEnabled}
              onChange={e => {
                const v = e.target.value;
                setRateBy(v);
                if (v === 'Manual Price') {
                  setPrice('');
                } else {
                  // restore market tick if available
                  const tick = selectedToken ? liveTicks[selectedToken] : null;
                  const next = buySell === 'Buy' ? tick?.ask : tick?.bid;
                  setPrice(next != null ? Number(next).toFixed(2) : '');
                }
              }}
              className={`w-full px-2 py-1 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm ${!isRateByEnabled ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <option value="Market Price">Market Price</option>
              <option value="Manual Price">Manual Price</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Price :</label>
            <input
              type="number"
              value={price}
              onChange={e => setPrice(e.target.value)}
              disabled={!isPriceEditable}
              className={`w-full px-2 py-1 rounded border border-gray-300 dark:border-slate-600 text-sm ${!isPriceEditable ? 'bg-gray-100 dark:bg-slate-700 cursor-not-allowed' : 'bg-white dark:bg-slate-700'}`}
            />
          </div>
          <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700/50">
            <input
              type="checkbox"
              id="brokerage"
              checked={brokerage}
              onChange={e => setBrokerage(e.target.checked)}
              className="w-4 h-4 cursor-pointer accent-blue-600"
            />
            <label htmlFor="brokerage" className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer flex-1">
              Include Brokerage
            </label>
          </div>
          <div className="flex gap-2 pt-2">
            <button
              onClick={handleManualOrderSubmit}
              disabled={loading || !isClient}
              className={`flex-1 px-4 py-2 rounded font-semibold text-sm transition shadow-md ${isClient ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-gray-400 text-gray-200 cursor-not-allowed'}`}
            >
              Submit
            </button>
            <button onClick={() => { resetManualOrderForm(); handleView(undefined, undefined, false, 0); }} className="flex-1 px-4 py-2 bg-gray-400 dark:bg-slate-600 text-white rounded font-semibold text-sm transition">Clear</button>
          </div>
          {!isClient && (
            <div className="text-xs text-yellow-700 dark:text-yellow-300 mt-2">Only for client users can place manual orders.</div>
          )}

        </>

      )}

    </div>

  );

  // --- Buy/Sell modal and close selected logic from Positions page ---
  const handleOpenModifyModal = (p: any, targetType: 'BUY' | 'SELL') => {
    // ✅ Transform users to format expected by OrderModal: { userId, username, name }
    const transformedClients = users
      .filter((u: any) => u.id !== 0 && u.id !== '0')
      .map((u: any) => ({
        userId: u.id || u.userId,
        username: u.username || u.name || '',
        name: u.name || u.username || ''
      }));

    // ✅ If roleId = 4 (client), pass direct userId. Otherwise (cumulative), allow user selection
    if (Number(displayRoleId) === 4) {
      // Client mode: set the specific user as selected (disabled field)
      const matchedProfile = transformedClients.find((u: any) => u.username === p.username);
      const targetClientId = p.userId || matchedProfile?.userId || userId;
      orderModal.setSelectedClient({
        userId: targetClientId,
        name: matchedProfile?.name || p.username,
        username: matchedProfile?.username || p.username
      });
      orderModal.setClientSearchTerm(`${matchedProfile?.name || p.username} (${matchedProfile?.username || p.username})`);
      orderModal.setAvailableClients([]);
    } else {
      // Cumulative mode: allow user selection without pre-selecting the first one
      if (transformedClients.length > 0) {
        orderModal.setAvailableClients(transformedClients);
        orderModal.setSelectedClient(null); // Don't pre-select - require user to choose
        orderModal.setClientSearchTerm(''); // Clear search term
      }
    }

    maxAvailableQuantityRef.current = p.exchange === 'CALLPUT' ? Math.abs(p.quantity) : 999999;
    const cachedConfig = p.token ? instrumentConfigRef.current[p.token] : null;
    const mergedConfig = { exchange: p.exchange, tradeSymbol: p.tradeSymbol, formattedTradeSymbol: p.formattedTradeSymbol, instrumentName: p.tradeSymbol, script: p.tradeSymbol, lotSize: cachedConfig?.lotSize || 100 };
    if (targetType === 'BUY') {
      orderModal.setBuyOrderQuantity(p.quantity.toString());
      orderModal.setBuyOrderPrice(p.averagePrice.toString());
      orderModal.setBuyOrderType('MARKET');
      orderModal.openBuyModal({ token: p.token || 0, config: mergedConfig });
    } else {
      orderModal.setSellOrderQuantity(p.quantity.toString());
      orderModal.setSellOrderPrice(p.averagePrice.toString());
      orderModal.setSellOrderType('MARKET');
      orderModal.openSellModal({ token: p.token || 0, config: mergedConfig });
    }
  };

  const handleOpenOwnPositionModal = async (p: any) => {
    try {
      console.log("👤 Opening own position modal for position:", p);
      setSelectedOwnPosition(p);
      setLoadingOwnPosition(true);

      // Fetch own user positions from API
      const response = await userManagementService.fetchOwnUserPositions(
        Number(userId),
        p.token || 0,
      );

      console.log("📦 Own positions API response:", response);

      if (response?.responseCode === '0' && response.data) {
        console.log("🎯 Transforming API response data...", { responseDataLength: response.data.length, parentPosition: p });

        // Transform API response data to match modal structure
        const userPositions: any[] = response.data.map((pos: any, idx: number) => {
          // Don't precalculate P&L here - let modal tbody recalculate with liveTicks (bid/ask)
          // This ensures consistency with socket updates using directional pricing
          
          const transformed = {
            username: pos.username,
            userId: pos.userId,
            name: pos.name,
            parentUsername: pos.parentUsername,
            parentUserId: pos.parentUserId,
            tradeSymbol: pos.tradeSymbol,
            price: pos.price,
            token: pos.token || p.token || 0,
            position: pos.netPosition,
            netQuantity: pos.netQuantity,
            quantity: pos.quantity || pos.netQuantity || 0,
            averagePrice: pos.netAvgPrice,
            lotSize: pos.lotSize || 1,  // ✅ Include lotSize for P&L multiplication
            pnl: 0,  // Will be recalculated in modal tbody
            pnlPercentage: 0,  // Will be recalculated in modal tbody
            netBuyQuantity: pos.netBuyQuantity,
            netBuyAveragePrice: pos.netBuyAveragePrice,
            netSellQuantity: pos.netSellQuantity,
            netSellAveragePrice: pos.netSellAveragePrice,
            exchange: pos.exchange || p.exchange,
            positionDays: pos.positionDays,
          };
          console.log(`📝 Transformed position [${idx}]:`, { raw: pos, transformed });
          return transformed;
        });

        console.log("✅ Final transformed array:", userPositions);

        // Set data for modal display
        setOwnDetailModalData(userPositions);
        console.log("✅ Called setOwnDetailModalData with:", userPositions.length, "items");
        setShowOwnPositionDetailModal(true);
        console.log("✅ Called setShowOwnPositionDetailModal(true)");
        setOwnDetailModalExchange(p.exchange);
        setOwnDetailModalSymbol(p.tradeSymbol);
      } else {
        console.error("❌ Own positions API error:", response?.responseMessage);
        toast.error(response?.responseMessage || "Failed to fetch own positions");
      }
    } catch (error) {
      console.error("❌ Error fetching own position:", error);
      toast.error("Failed to fetch position details");
    } finally {
      setLoadingOwnPosition(false);
    }
  };

  // ✅ Handle opening view position modal (shows View Position Details)
  const handleOpenViewPositionModal = async (p: any) => {
    try {
      console.log("📊 Opening view modal for position:", p);
      setLoadingRowClickModal(true);
      setSelectedViewPosition(p);

      const payload = {
        requestTimestamp: Date.now().toString(),
        userId: Number(userId),
        data: {
          userId: Number(userId),
          token: p.token || 0,
        }
      };

      const response = await authFetchPost(
        API_ENDPOINTS.OMS.POSITIONS_PORTAL,
        payload
      );

      const result = await response.json();
      console.log("📦 View modal API response:", result);

      if (result?.responseCode === "0" && result?.data) {
        console.log("✅ Setting rowClickModalData and showing modal");
        setRowClickModalData(result.data);
        setShowRowClickModal(true);
        setViewModalExchange(p.exchange);
        setViewModalSymbol(p.tradeSymbol);
      } else {
        console.error("❌ API Error:", result?.responseMessage);
        toast.error(result?.responseMessage || "Failed to fetch position details");
      }
    } catch (error) {
      console.error("❌ Error fetching view position details:", error);
      toast.error("Failed to fetch position details");
    } finally {
      setLoadingRowClickModal(false);
    }
  };

  const handleValidatedQuantityChange = (val: string, methodType: 'BUY' | 'SELL') => {
    const requestedQty = parseInt(val) || 0;
    if (methodType === 'SELL' && orderModal.selectedOrderInstrument?.config?.exchange === 'CALLPUT') {
      if (requestedQty > maxAvailableQuantityRef.current) {
        toast.error(`Sells cannot exceed your current open holding of ${maxAvailableQuantityRef.current} lots for CALLPUT positions.`);
        orderModal.setSellOrderQuantity(maxAvailableQuantityRef.current.toString());
        return;
      }
    }
    if (methodType === 'BUY') orderModal.setBuyOrderQuantity(val);
    else orderModal.setSellOrderQuantity(val);
  };

  const handleBuySubmitAction = async () => {
    const currentTick = orderModal.selectedOrderInstrument?.token ? liveTicks[orderModal.selectedOrderInstrument.token] : null;
    const isSuccess = await orderModal.submitBuyOrder(currentTick);
    if (isSuccess) orderModal.closeBuyModal();
  };

  const handleSellSubmitAction = async () => {
    const currentTick = orderModal.selectedOrderInstrument?.token ? liveTicks[orderModal.selectedOrderInstrument.token] : null;
    const isSuccess = await orderModal.submitSellOrder(currentTick);
    if (isSuccess) orderModal.closeSellModal();
  };

  const getPnLColor = (pnl: number) => {
    if (pnl > 0) return 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20';
    if (pnl < 0) return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20';
    return 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/30';
  };

  const getCMPColor = (ltp: number | null, avg: number) => {
    if (!ltp) return 'text-blue-600 dark:text-blue-400';
    return ltp >= avg
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-red-600 dark:text-red-400';
  };

  const handleCloseSelectedPositions = async () => {
    const userData = localStorage.getItem('userData')
    const user = userData ? JSON.parse(userData) : null
    const loggedInUserId = user?.userId

    if (selectedPositions.size === 0) return;

    // ✅ Use modal confirmation instead of window.confirm
    setAlertConfig({
      title: "⚠️ Close Positions?",
      message: [
        `Are you sure you want to close the ${selectedPositions.size} selected position${selectedPositions.size > 1 ? "(s)" : ""}?`,
        "",
        "This action cannot be undone.",
      ],
      confirmText: "Yes, Close Positions",
      onConfirm: async () => {
        try {
          setLoading(true);
          
          // ✅ Extract all positionIds from selected positions (like Positions.tsx)
          const allPositionIds: number[] = [];
          filteredPositions.forEach((p) => {
            if (selectedPositions.has(p.positionId)) {
              // If we have multiple positionIds (from users array), add them all
              if (p.positionIds && p.positionIds.length > 0) {
                allPositionIds.push(...p.positionIds);
              } else {
                allPositionIds.push(p.positionId);
              }
            }
          });

          const payload = {
            userId: loggedInUserId,
            requestTimestamp: new Date().getTime().toString(),
            deviceId: "WEB",
            tradeOrderMethod: "WEB",
            data: allPositionIds  // ✅ Send all extracted positionIds with userIds
          };
          
          const response = await authFetchPost(API_ENDPOINTS.OMS.CLOSE_MULTIPLE_POSITIONS, payload);
          
          const result = await response.json();
          if (result?.responseCode === '0' || result?.status === 'success') {
            toast.success('Selected positions closed successfully');
            setSelectedPositions(new Set());
            handleView();
          } else {
            toast.error(result?.responseMessage || result?.message || "Failed to close positions");
          }
        } catch (err) {
          toast.error("Error closing positions");
        } finally {
          setLoading(false);
          setAlertOpen(false);
        }
      },
    });
    setAlertOpen(true);
  };

  useEffect(() => {
    if (!isManualOrderEnabled) {
      unsubscribeCurrentFeed();
      setFilteredPositions([]);
      setPositionData(null);
      setSelectedPositions(new Set());
    }
  }, [isManualOrderEnabled, unsubscribeCurrentFeed]);

  // ✅ Debug logging for own modal state
  useEffect(() => {
    if (showOwnPositionDetailModal) {
      console.log("📢 OwnPositionDetailModal shown with data:", {
        showOwnPositionDetailModal,
        ownDetailModalDataLength: ownDetailModalData?.length,
        ownDetailModalData
      });
    }
  }, [showOwnPositionDetailModal, ownDetailModalData]);

  // ✅ Debug logging for modal state changes
  useEffect(() => {
    console.log("🔔 Modal State Changed:", {
      showOwnPositionDetailModal,
      ownDetailModalDataLength: ownDetailModalData?.length,
      ownDetailModalData: ownDetailModalData,
      showRowClickModal,
      showTradesModal,
      selectedViewPosition: !!selectedViewPosition,
      rowClickModalData: !!rowClickModalData,
      tradesModalSymbol
    });
  }, [showOwnPositionDetailModal, ownDetailModalData, showRowClickModal, showTradesModal, selectedViewPosition, rowClickModalData, tradesModalSymbol]);

  // --- Table and content (now matches Positions page) ---
  return (
    <FilterLayout
      filters={filters}
      filterWidthClass="w-[350px]"
      storageKey="userPositions:showFilters"
    >
      <div className="flex flex-col h-full bg-white/70 dark:bg-slate-800/60 rounded-xl border border-slate-200/60 dark:border-slate-700/60 shadow-lg backdrop-blur-sm overflow-hidden">

        {(isManualOrderEnabled || filteredPositions.length > 0) && tab !== 'cfMarginSquareOff' && (

          <div className="flex-shrink-0 px-6 py-5 border-b border-slate-200/70 dark:border-slate-700/70 bg-gradient-to-r from-white/80 via-blue-50/80 to-white/80 dark:from-slate-800/80 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2"><Briefcase className="w-7 h-7 text-blue-500" /> Positions</h1>
              <div className={`grid gap-4 ${isClient ? 'grid-cols-9' : 'grid-cols-8'}`}>
                <div className="w-20 text-center"><div className="text-xl font-bold text-slate-900 dark:text-white">{stats.total}</div><div className="text-xs text-slate-600 dark:text-slate-400 font-medium">Total</div></div>
                <div className="w-20 text-center"><div className="text-xl font-bold text-blue-600">{stats.buy}</div><div className="text-xs text-slate-600 dark:text-slate-400 font-medium">Buy</div></div>
                <div className="w-20 text-center"><div className="text-xl font-bold text-red-600">{stats.sell}</div><div className="text-xs text-slate-600 dark:text-slate-400 font-medium">Sell</div></div>
                <div className="w-36 text-center"><div className={`text-xl font-bold ${stats.pnl >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>₹{stats.pnl.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</div><div className="text-xs text-slate-600 dark:text-slate-400 font-medium">PnL</div></div>
                <div className="w-36 text-center"><div className="text-xl font-bold text-orange-600">₹{stats.brokerage.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</div><div className="text-xs text-slate-600 dark:text-slate-400 font-medium">Bk</div></div>
                <div className="w-36 text-center"><div className="text-xl font-bold text-blue-600">₹{stats.balance.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</div><div className="text-xs text-slate-600 dark:text-slate-400 font-medium">Bal</div></div>
                {isClient && (<div className="w-36 text-center"><div className="text-xl font-bold text-purple-600">₹{stats.credits.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</div><div className="text-xs text-slate-600 dark:text-slate-400 font-medium">CRD</div></div>)}
                <div className="w-36 text-center"><div className={`text-xl font-bold ${stats.equity >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>₹{stats.equity.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</div><div className="text-xs text-slate-600 dark:text-slate-400 font-medium">Equity</div></div>
                <div className="w-36 text-center"><div className={`text-xl font-bold ${stats.totalPnL >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>₹{stats.totalPnL.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</div><div className="text-xs text-slate-600 dark:text-slate-400 font-medium">Total P&L</div></div>
              </div>
            </div>
          </div>
        )}
        {selectedPositions.size > 0 && tab !== 'cfMarginSquareOff' && (
          <div className="flex-shrink-0 px-6 py-3 bg-red-50 dark:bg-red-900/20 border-b border-red-200 dark:border-red-900/50 flex items-center justify-between">
            <span className="text-sm font-bold text-red-700 dark:text-red-300">{selectedPositions.size} positions selected</span>
            <button onClick={handleCloseSelectedPositions} disabled={loading} className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded shadow-sm">
              Close Selected Positions
            </button>
          </div>
        )}
        <div className="flex-1 overflow-auto scrollbar-thin">
          {/* ✅ Show table when addOrder tab is selected, or when cfMarginSquareOff is NOT selected (for master without manual order) */}
          {tab !== 'cfMarginSquareOff' ? (
            loading ? (
              <div className="h-full flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" />
              </div>
            ) : (
              <table className="w-full border-collapse min-w-max">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 z-10 border-b-2 border-blue-100 dark:border-blue-900">
                  <tr>
                    <th className="px-3 py-4 text-center">
                      <input type="checkbox" checked={sortedData.length > 0 && selectedPositions.size === sortedData.length} onChange={() => setSelectedPositions(selectedPositions.size === sortedData.length ? new Set() : new Set(sortedData.map(p => p.positionId)))} className="cursor-pointer" />
                    </th>
                    {/* ✅ Only show View & Own columns for non-client users (roleId !== 4) */}
                    {Number(displayRoleId) !== 4 && (
                      <>
                        <th className="px-4 py-4 text-center text-xs font-bold uppercase tracking-wider">View</th>
                        <th className="px-4 py-4 text-center text-xs font-bold uppercase tracking-wider">Own</th>
                      </>
                    )}
                    {hasMarketTradeRights && (
                      <>
                        <th className="px-4 py-4 text-center text-xs font-bold uppercase tracking-wider">Buy</th>
                        <th className="px-4 py-4 text-center text-xs font-bold uppercase tracking-wider text-red-600">Sell</th>
                      </>
                    )}
                    <th 
                      className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition"
                      onClick={() => handleSort('exchange')}
                    >
                      <div className="flex items-center gap-2">Exchange {getSortIcon('exchange')}</div>
                    </th>
                    <th 
                      className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition"
                      onClick={() => handleSort('position')}
                    >
                      <div className="flex items-center gap-2">Position {getSortIcon('position')}</div>
                    </th>
                    <th 
                      className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition"
                      onClick={() => handleSort('tradeSymbol')}
                    >
                      <div className="flex items-center gap-2">Symbol {getSortIcon('tradeSymbol')}</div>
                    </th>
                    <th 
                      className="px-6 py-4 text-center text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition"
                      onClick={() => handleSort('quantity')}
                    >
                      <div className="flex items-center justify-center gap-2">Qty {getSortIcon('quantity')}</div>
                    </th>
                    <th 
                      className="px-6 py-4 text-right text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition"
                      onClick={() => handleSort('averagePrice')}
                    >
                      <div className="flex items-center justify-end gap-2">Avg Rate {getSortIcon('averagePrice')}</div>
                    </th>
                    <th 
                      className="px-6 py-4 text-right text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition"
                      onClick={() => handleSort('ltp')}
                    >
                      <div className="flex items-center justify-end gap-2">CMP {getSortIcon('ltp')}</div>
                    </th>
                    <th 
                      className="px-6 py-4 text-right text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition"
                      onClick={() => handleSort('pnl')}
                    >
                      <div className="flex items-center justify-end gap-2">P&L {getSortIcon('pnl')}</div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {sortedData.length === 0 ? (
                    <tr><td colSpan={7 + 1 + (Number(displayRoleId) !== 4 ? 2 : 0) + (hasMarketTradeRights ? 2 : 0)} className="text-center py-8 text-gray-400">No positions found.</td></tr>
                  ) : sortedData.map((p, index) => (
                    <tr key={p.positionId || `pos_${index}`} className={`hover:bg-blue-50/50 dark:hover:bg-slate-700/50 transition-colors ${selectedPositions.has(p.positionId) ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}>
                      <td className="px-3 py-4 text-center">
                        <input type="checkbox" checked={selectedPositions.has(p.positionId)} onChange={() => { const next = new Set(selectedPositions); next.has(p.positionId) ? next.delete(p.positionId) : next.add(p.positionId); setSelectedPositions(next); }} className="cursor-pointer" />
                      </td>
                      {/* ✅ Only show View & Own columns for non-client users */}
                      {Number(displayRoleId) !== 4 && (
                        <>
                          <td className="px-4 py-4 text-center"><button onClick={() => handleOpenViewPositionModal(p)} className="p-2 hover:bg-blue-100 dark:hover:bg-blue-900 rounded-lg"><Eye className="w-4 h-4 text-blue-600" /></button></td>
                          <td className="px-4 py-4 text-center"><button onClick={() => { console.log("🖱️ Own User button clicked for position:", p); handleOpenOwnPositionModal(p); }} disabled={loadingOwnPosition} className="p-2 hover:bg-purple-100 dark:hover:bg-purple-900 rounded-lg" title="View own positions"><Eye className="w-4 h-4 text-purple-600" /></button></td>
                        </>
                      )}
                      {hasMarketTradeRights && (
                        <>
                          <td className="px-4 py-4 text-center"><button onClick={() => handleOpenModifyModal(p, 'BUY')} disabled={!hasMarketTradeRights} title={!hasMarketTradeRights ? BUY_SELL_DISABLED_MESSAGE : "Buy"} className="bg-green-600 hover:bg-green-700 text-white font-bold text-xs px-2.5 py-1 rounded transition-all shadow hover:scale-105">B</button></td>
                          <td className="px-4 py-4 text-center"><button onClick={() => handleOpenModifyModal(p, 'SELL')} disabled={!hasMarketTradeRights} title={!hasMarketTradeRights ? BUY_SELL_DISABLED_MESSAGE : "Sell"} className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-2.5 py-1 rounded transition-all shadow hover:scale-105">S</button></td>
                        </>
                      )}
                      <td className="px-6 py-4 text-left"><span className="text-xs font-bold text-purple-600 bg-purple-50 dark:bg-purple-900/20 px-2 py-1 rounded border border-purple-200 uppercase">{p.exchange}</span></td>
                      <td className="px-6 py-4 text-left"><span className={`text-xs font-bold uppercase px-2 py-1 rounded border ${p.position === 'BUY' ? 'text-blue-600 border-blue-200 bg-blue-50' : 'text-red-600 border-red-200 bg-red-50'}`}>{p.position}</span></td>
                      <td className={`px-6 py-4 text-left font-bold cursor-pointer hover:underline ${p.position === 'BUY' ? 'text-blue-600' : 'text-red-600'}`} onClick={() => { setTradesModalSymbol(p.tradeSymbol); setTradesModalToken(p.token || null); setTradesModalExchange(p.exchange); setShowTradesModal(true); }}>{p.tradeSymbol}</td>
                      <td className="px-6 py-4 text-center font-bold text-sm">{p.quantity}</td>
                      <td className="px-6 py-4 text-right font-mono text-sm">{p.averagePrice.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</td>
                      <td className={`px-6 py-4 text-right font-mono text-sm font-bold ${getCMPColor(p.ltp, p.averagePrice)}`}>{p.ltp?.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 }) || '0.0000'}</td>
                      <td className={`px-6 py-4 text-right font-mono text-sm font-bold rounded-lg ${getPnLColor(p.pnl)}`}>{p.pnl.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : (
            <>
              {tab === 'cfMarginSquareOff' && (
                <CFMarginOnUsers username={username} userId={userId} roleId={roleId} user={user} />
              )}
              {tab === 'none' && (
                <div className="h-full flex items-center justify-center">
                  <div className="text-center text-slate-500 dark:text-slate-400">
                    <p className="text-lg font-semibold mb-2">Click "CF Margin Square Off" to view CF Margin Users</p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Own User Position Details Modal */}
        {showOwnPositionDetailModal && createPortal(
          <>
            {/* Backdrop - LOWER z-index */}
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              style={{ zIndex: childModalZIndex }}
              onClick={() => {
                setShowOwnPositionDetailModal(false);
                setOwnDetailModalData([]);
                setSelectedOwnPosition(null);
                setLoadingOwnPosition(false);
              }}
            />

            {/* Modal Container - HIGHER z-index */}
            <div
              className="fixed inset-0 flex items-center justify-center p-4"
              style={{ zIndex: childModalZIndex + 1, pointerEvents: 'auto' }}
            >
              <div
                className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-7xl max-h-[90vh] overflow-hidden flex flex-col"
                style={{ pointerEvents: 'auto' }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="bg-gradient-to-r from-blue-600 to-blue-700 dark:from-blue-900 dark:to-blue-800 px-8 py-4 flex items-center justify-between flex-shrink-0">
                  <h2 className="text-xl font-bold text-white">Own User Open Positions</h2>
                  <button
                    onClick={() => {
                      setShowOwnPositionDetailModal(false);
                      setOwnDetailModalData([]);
                      setSelectedOwnPosition(null);
                      setLoadingOwnPosition(false);
                    }}
                    className="text-white hover:bg-blue-500/20 p-2 rounded-lg transition"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                {/* Table Container */}
                <div className="flex-1 overflow-auto">
                  {ownDetailModalData && ownDetailModalData.length > 0 ? (
                    <table className="w-full border-collapse">
                      <thead className="sticky top-0 bg-slate-200 dark:bg-slate-700 z-20">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">Username</th>
                          <th className="px-6 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">Name</th>
                          <th className="px-6 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">Parent</th>
                          <th className="px-6 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">Symbol</th>
                          <th className="px-6 py-3 text-center text-xs font-bold uppercase tracking-wider whitespace-nowrap">Position</th>
                          <th className="px-6 py-3 text-right text-xs font-bold uppercase tracking-wider whitespace-nowrap">Qty</th>
                          <th className="px-6 py-3 text-right text-xs font-bold uppercase tracking-wider whitespace-nowrap">Avg Price</th>
                          <th className="px-6 py-3 text-right text-xs font-bold uppercase tracking-wider whitespace-nowrap">CMP</th>
                          <th className="px-6 py-3 text-right text-xs font-bold uppercase tracking-wider whitespace-nowrap">P&L</th>
                          <th className="px-6 py-3 text-right text-xs font-bold uppercase tracking-wider whitespace-nowrap">% P&L</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {ownDetailModalData.map((pos: any, idx: number) => {
                          // ✅ Match UserWisePosition.tsx socket calculation: use position field + lotSize
                          const tickData = liveTicks[pos.token];
                          const price = tickData 
                            ? (pos.position === "BUY" ? (tickData.bid === 0 ? tickData.ltp : tickData.bid) : (tickData.ask === 0 ? tickData.ltp : tickData.ask)) 
                            : pos.price;
                          
                          const priceChange = pos.position === 'BUY'
                            ? price - pos.averagePrice
                            : pos.averagePrice - price;
                          const livePnl = priceChange * Math.abs(pos.netQuantity || pos.quantity) * (pos.lotSize || 1);
                          const amount = pos.averagePrice * Math.abs(pos.netQuantity || pos.quantity) * (pos.lotSize || 1);
                          const livePnlPercentage = amount !== 0 ? (livePnl * 100) / amount : 0;

                          return (
                            <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition">
                              <td className="px-6 py-4 text-sm font-semibold text-blue-600 dark:text-blue-400 cursor-pointer hover:underline" onClick={(e) => handleUserNameClick(e, pos.username, pos.userId)}>
                                {isLoadingUser ? 'Loading...' : pos.username}
                              </td>
                              <td className="px-6 py-4 text-sm text-slate-700 dark:text-slate-300">{pos.name || "-"}</td>
                              <td className="px-6 py-4 text-sm">
                                {pos.parentUsername ? (
                                  <button
                                    onClick={(e) => handleUserNameClick(e, pos.parentUsername, pos.parentUserId)}
                                    disabled={isLoadingUser}
                                    className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
                                  >
                                    {isLoadingUser ? 'Loading...' : pos.parentUsername}
                                  </button>
                                ) : (
                                  "-"
                                )}
                              </td>
                              <td className="px-6 py-4 text-sm font-semibold text-slate-900 dark:text-white">{pos.tradeSymbol}</td>
                              <td className="px-6 py-4 text-center">
                                <span className={`text-xs font-bold px-3 py-1 rounded-lg ${pos.position === "BUY"
                                    ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                                    : "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300"
                                  }`}>
                                  {pos.position}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-right text-sm font-bold text-slate-900 dark:text-white">{pos.netQuantity || pos.quantity}</td>
                              <td className="px-6 py-4 text-right text-sm font-mono text-slate-900 dark:text-white">₹{pos.averagePrice?.toLocaleString("en-IN", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</td>
                              <td className="px-6 py-4 text-right text-sm font-mono text-slate-900 dark:text-white font-bold">₹{price?.toLocaleString("en-IN", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</td>
                              <td className={`px-6 py-4 text-right text-sm font-mono font-bold ${livePnl > 0 ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20" : livePnl < 0 ? "text-red-600 bg-red-50 dark:bg-red-900/20" : "text-slate-600"}`}>
                                ₹{livePnl?.toLocaleString("en-IN", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}
                              </td>
                              <td className={`px-6 py-4 text-right text-sm font-mono font-bold ${livePnlPercentage > 0 ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20" : livePnlPercentage < 0 ? "text-red-600 bg-red-50 dark:bg-red-900/20" : "text-slate-600"}`}>
                                {livePnlPercentage?.toFixed(2)}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <div className="flex items-center justify-center h-64">
                      <p className="text-slate-500 dark:text-slate-400 text-lg">No positions to display</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>,
          document.body
        )}

        {/* View Position Details Modal */}
        {showRowClickModal && rowClickModalData && createPortal(
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" style={{ zIndex: childModalZIndex, pointerEvents: 'none' }}>
            <PositionDetailModal
              isOpen={showRowClickModal}
              data={rowClickModalData}
              selectedPosition={selectedViewPosition}
              loading={loadingRowClickModal}
              liveTicks={liveTicks}
              depth={depth + 1}
              onClose={() => {
                setShowRowClickModal(false);
                setRowClickModalData(null);
                setSelectedViewPosition(null);
              }}
            />
          </div>,
          document.body
        )}

        {/* Trades Modal */}
        {showTradesModal && createPortal(
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" style={{ zIndex: childModalZIndex }}>
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-[1500px] h-[90vh] flex flex-col">
              {/* Header */}
              <div className="bg-gradient-to-r from-blue-50 via-slate-50 to-blue-50 dark:from-slate-800 dark:via-slate-800 dark:to-slate-700 px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between flex-shrink-0">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Trades - {tradesModalSymbol}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    View all trades for this symbol
                  </p>
                </div>
                <button
                  onClick={() => setShowTradesModal(false)}
                  className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
                  title="Close modal"
                >
                  <X size={24} />
                </button>
              </div>
              {/* Content */}
              <div className="flex-1 overflow-y-auto">
                <TradesPage symbol={tradesModalSymbol} token={tradesModalToken} exchange={tradesModalExchange} hideCheckboxes={true} />
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* Order Modals */}
        <OrderModal
          isOpen={orderModal.showBuyOrderModal}
          onClose={orderModal.closeBuyModal}
          orderType="BUY"
          selectedInstrument={orderModal.selectedOrderInstrument}
          liveData={orderModal.selectedOrderInstrument?.token ? liveTicks[orderModal.selectedOrderInstrument.token] : null}
          orderQuantity={orderModal.buyOrderQuantity}
          onOrderQuantityChange={(val) => handleValidatedQuantityChange(val, 'BUY')}
          orderPrice={orderModal.buyOrderPrice}
          onOrderPriceChange={orderModal.setBuyOrderPrice}
          orderMethod={orderModal.buyOrderType}
          onOrderMethodChange={orderModal.setBuyOrderType}
          orderRemark={orderModal.buyOrderRemark}
          onOrderRemarkChange={orderModal.setBuyOrderRemark}
          isAdminUser={Number(displayRoleId) !== 4}
          clientSearchTerm={orderModal.clientSearchTerm}
          onClientSearchChange={orderModal.setClientSearchTerm}
          availableClients={orderModal.availableClients}
          selectedClient={orderModal.selectedClient}
          onClientSelect={orderModal.setSelectedClient}
          isSubmitting={orderModal.isBuyOrderSubmitting}
          onSubmit={handleBuySubmitAction}
          onCancel={() => orderModal.resetBuyForm(true)}
          modalPosition={orderModal.buyModalPosition}
          onDragStart={(e) => handleDragSetup(e, 'BUY')}
          isDragging={orderModal.isDraggingBuy}
        />
        <OrderModal
          isOpen={orderModal.showSellOrderModal}
          onClose={orderModal.closeSellModal}
          orderType="SELL"
          selectedInstrument={orderModal.selectedOrderInstrument}
          liveData={orderModal.selectedOrderInstrument?.token ? liveTicks[orderModal.selectedOrderInstrument.token] : null}
          orderQuantity={orderModal.sellOrderQuantity}
          onOrderQuantityChange={(val) => handleValidatedQuantityChange(val, 'SELL')}
          orderPrice={orderModal.sellOrderPrice}
          onOrderPriceChange={orderModal.setSellOrderPrice}
          orderMethod={orderModal.sellOrderType}
          onOrderMethodChange={orderModal.setSellOrderType}
          orderRemark={orderModal.sellOrderRemark}
          onOrderRemarkChange={orderModal.setSellOrderRemark}
          isAdminUser={Number(displayRoleId) !== 4}
          clientSearchTerm={orderModal.clientSearchTerm}
          onClientSearchChange={orderModal.setClientSearchTerm}
          availableClients={orderModal.availableClients}
          selectedClient={orderModal.selectedClient}
          onClientSelect={orderModal.setSelectedClient}
          isSubmitting={orderModal.isSellOrderSubmitting}
          onSubmit={handleSellSubmitAction}
          onCancel={() => orderModal.resetSellForm(true)}
          modalPosition={orderModal.sellModalPosition}
          onDragStart={(e) => handleDragSetup(e, 'SELL')}
          isDragging={orderModal.isDraggingSell}
        />

        {/* User Details Modal - for clicking on username/parent in Own User Positions */}
        {selectedUser && (
          <>
            {console.log("🔄 Rendering UserDetailsModal with selectedUser:", selectedUser)}
            <UserDetailsModal
              user={selectedUser}
              depth={depth + 1}
              onClose={() => {
                console.log("🔄 UserDetailsModal onClose called");
                setSelectedUser(null);
              }}
              onToggle={() => { }}
            />
          </>
        )}

        {/* ✅ Close Positions Confirmation Modal */}
        <ConfirmAlert
          isOpen={alertOpen}
          title={alertConfig.title}
          message={alertConfig.message}
          confirmText={alertConfig.confirmText}
          isLoading={loading}
          onConfirm={alertConfig.onConfirm}
          onCancel={() => setAlertOpen(false)}
        />
      </div>
    </FilterLayout>
  );
};

export default UserPositionsPanel;