import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { X, ArrowLeft, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import FilterLayout from '../../components/FilterLayout';
import userManagementService from '../../services/userManagementService';
import DownloadReport from '../../components/DownloadReport';
import { useDownloadReport } from '../../hooks/useDownloadReport';
import { useSorting } from '../../hooks/useSorting';
import { API_ENDPOINTS } from '../../config/apiConfig';

interface SettlementProps {
  username?: string;
  userId?: string | number;
  roleId?: string;
  user?: any;
}

const Settlement: React.FC<SettlementProps> = ({
  username,
  userId: propsUserId,
  roleId,
  user: userDetails
}) => {
  // Modal mode detection
  const isModalMode = !!userDetails;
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

  // 2. Use it in state
  const [dates, setDates] = useState({
    from: getMondayOfCurrentWeek(), // Uses your Monday logic
    to: new Date().toISOString().split('T')[0] // Defaults to Today
  });
  const [opening, setOpening] = useState<'WITH' | 'WITHOUT'>('WITHOUT');
  
  const [mainData, setMainData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const [modalUserStack, setModalUserStack] = useState<number[]>([]);
  const [modalData, setModalData] = useState<any>(null);
  const [modalLoading, setModalLoading] = useState(false);

  const activeModalUserId = modalUserStack.length > 0 ? modalUserStack[modalUserStack.length - 1] : null;

  // Get logged in user ID
  const userDataStr = localStorage.getItem('userData');
  const userData = userDataStr ? JSON.parse(userDataStr) : null;
  const loggedInUserId = isModalMode ? Number(propsUserId) || 0 : (userData?.userId || 31);

  // Initialize download hook
  const downloadReport = useDownloadReport({
    apiEndpoint: API_ENDPOINTS.REPORTS.SETTLEMENT_DOWNLOAD,
    filename: 'settlement',
    onBeforeDownload: () => setIsDownloading(true),
    onAfterDownload: () => setIsDownloading(false)
  });

  // Handle download with current filters
  const handleDownloadReport = async (format: 'pdf' | 'excel') => {
    if (!mainData) {
      toast.error('No settlement data to download');
      return;
    }

    try {
      await downloadReport.download(format, {
        userId: loggedInUserId,
        requestTimestamp: Date.now().toString(),
        data: {
          from: dates.from,
          to: dates.to,
          opening: opening,
          searchUserId: loggedInUserId
        }
      }, {
        pdf: format === 'pdf'
      });
    } catch (error) {
      console.error('Download error:', error);
    }
  };

  const handleView = async () => {
    setLoading(true);
    try {
      const response = await userManagementService.fetchSettlement({
        from: dates.from, to: dates.to, opening, searchUserId: loggedInUserId
      }, loggedInUserId);
      if (response?.responseCode === '0') setMainData(response.data);
      else toast.error("Failed to load settlement");
    } catch { toast.error("Error connecting to server"); }
    finally { setLoading(false); }
  };

  const fetchModalData = async (userId: number) => {
    setModalLoading(true);
    try {
      const response = await userManagementService.fetchSettlement({
        from: dates.from, to: dates.to, opening, searchUserId: userId
      }, userId);
      if (response?.responseCode === '0') setModalData(response.data);
      else toast.error("Failed to load sub-user data");
    } catch { toast.error("Error connecting to server"); }
    finally { setModalLoading(false); }
  };

  useEffect(() => { handleView(); }, []);
  useEffect(() => { if (activeModalUserId) fetchModalData(activeModalUserId); }, [activeModalUserId]);

  return (
    <div className="flex flex-col h-[calc(100vh-180px)] overflow-hidden bg-gradient-to-br from-slate-100 via-blue-50 to-slate-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-4">
      <div className="flex flex-col h-full max-w-[1800px] mx-auto w-full mt-5">
        <FilterLayout storageKey="settlement:showFilters" filterWidthClass="lg:w-[16%]" filters={
            <div className="space-y-4 p-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">From Date :</label>
                <input 
                  type="date" 
                  value={dates.from} 
                  onChange={e => setDates({...dates, from: e.target.value})} 
                  className="w-full px-3 py-2 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm" 
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">To Date :</label>
                <input 
                  type="date" 
                  value={dates.to} 
                  onChange={e => setDates({...dates, to: e.target.value})} 
                  className="w-full px-3 py-2 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm" 
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">Opening :</label>
                <select 
                  value={opening} 
                  onChange={e => setOpening(e.target.value as 'WITH' | 'WITHOUT')} 
                  className="w-full px-3 py-2 rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm"
                >
                  <option value="WITHOUT">WITHOUT</option>
                  <option value="WITH">WITH</option>
                </select>
              </div>
              <button 
                onClick={handleView} 
                disabled={loading}
                className="w-full py-2 bg-orange-500 hover:bg-orange-600 text-white rounded font-bold text-sm transition disabled:opacity-50"
              >
                {loading ? 'Loading...' : 'View'}
              </button>

              {/* Download Report Section */}
              <div className="border-t border-gray-300 dark:border-slate-600 pt-4 mt-4">
                <DownloadReport
                  onDownload={handleDownloadReport}
                  isDisabled={isDownloading || !mainData}
                  label="Download Report :"
                />
              </div>
            </div>
          }>
          <div className="flex flex-col h-full bg-white/70 dark:bg-slate-800/60 rounded-xl border border-slate-200/60 shadow-lg backdrop-blur-sm overflow-hidden">
            {/* Summary Header Section */}
            {mainData && (
              <div className="flex-shrink-0 px-6 py-4 border-b border-slate-200/70 dark:border-slate-700/70 bg-gradient-to-r from-white/80 via-blue-50/80 to-white/80 dark:from-slate-800/80 dark:via-slate-700/80 dark:to-slate-800/80 backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settlement Report</h1>
                  <div className="grid grid-cols-4 gap-8">
                    <SummaryItem 
                      label="Profit" 
                      value={mainData.netProfit?.netPnl || 0} 
                      color="emerald" 
                    />
                    <SummaryItem 
                      label="Loss" 
                      value={mainData.netLoss?.netPnl || 0} 
                      color="emerald" 
                    />
                    <SummaryItem 
                      label="Total Brokerage" 
                      value={(mainData.netProfit?.totalBrokerage || 0) + (mainData.netLoss?.totalBrokerage || 0)} 
                      color="blue" 
                    />
                    <SummaryItem 
                      label="Net Settlement" 
                      value={(mainData.netProfit?.netPnl || 0) + (mainData.netLoss?.netPnl || 0)} 
                      color="emerald" 
                    />
                  </div>
                </div>
              </div>
            )}
            {/* Table Section */}
            <div className="flex-1 overflow-auto p-6">
              {loading ? <div>Loading...</div> : mainData && <SettlementTable data={mainData} onUserClick={(id: number) => setModalUserStack([id])} />}
            </div>
          </div>
        </FilterLayout>
      </div>

      {activeModalUserId && (
        <div className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-md flex items-center justify-center pt-[12%]">
          <div className="w-full max-w-6xl bg-[#0b1221] rounded-3xl border border-slate-800 shadow-2xl flex flex-col max-h-[90vh] animate-in slide-in-from-bottom-8 duration-300 overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-4">
                {modalUserStack.length > 1 && (
                  <button onClick={() => setModalUserStack(prev => prev.slice(0, -1))} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-white transition"><ArrowLeft size={20}/></button>
                )}
                <h2 className="text-xl font-bold text-white tracking-tight">{modalData?.username || "Sub-User Breakdown"}</h2>
              </div>
              <button onClick={() => setModalUserStack([])} className="p-2 hover:bg-slate-800 rounded-xl transition"><X className="text-slate-400 hover:text-white" /></button>
            </div>
            
            <div className="px-6 py-4 bg-[#0f172a] border-b border-slate-800 flex items-center gap-4 shrink-0">
              <input type="date" value={dates.from} onChange={e => setDates({...dates, from: e.target.value})} className="px-3 py-1.5 rounded bg-slate-800 text-white text-sm border border-slate-700" />
              <input type="date" value={dates.to} onChange={e => setDates({...dates, to: e.target.value})} className="px-3 py-1.5 rounded bg-slate-800 text-white text-sm border border-slate-700" />
              <button onClick={() => activeModalUserId && fetchModalData(activeModalUserId)} className="px-6 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded transition">View</button>
            </div>

            {/* Modal Summary Section */}
            {modalData && (
              <div className="px-6 py-4 bg-[#0b1221] border-b border-slate-800 flex items-center justify-end gap-8 shrink-0">
                <SummaryItem 
                  label="Profit" 
                  value={modalData.netProfit?.netPnl || 0} 
                  color="emerald" 
                  size="lg"
                />
                <SummaryItem 
                  label="Loss" 
                  value={modalData.netLoss?.netPnl || 0} 
                  color="emerald" 
                  size="lg"
                />
                <SummaryItem 
                  label="Total Brokerage" 
                  value={(modalData.netProfit?.totalBrokerage || 0) + (modalData.netLoss?.totalBrokerage || 0)} 
                  color="blue" 
                  size="lg"
                />
                <SummaryItem 
                  label="Net Settlement" 
                  value={(modalData.netProfit?.netPnl || 0) + (modalData.netLoss?.netPnl || 0)} 
                  color="emerald" 
                  size="lg"
                />
              </div>
            )}

            <div className="flex-1 overflow-auto p-6 bg-[#0b1221]">
              {modalLoading ? <div className="text-white text-center p-10">Loading...</div> : modalData && <SettlementTable data={modalData} onUserClick={(id: number) => setModalUserStack(prev => [...prev, id])} isDark />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SettlementTable = ({ data, onUserClick }: any) => {
  const getSummary = (key: string) => (key === 'profit' ? data.netProfit : data.netLoss);
  
  // Sorting for both profit and loss tables
  const { sortColumn: profitSortColumn, sortDirection: profitSortDirection, handleSort: handleProfitSort, sortedData: sortedProfit, getSortIcon: getProfitSortIcon } = useSorting({ data: data.profit || [] });
  const { sortColumn: lossSortColumn, sortDirection: lossSortDirection, handleSort: handleLossSort, sortedData: sortedLoss, getSortIcon: getLossSortIcon } = useSorting({ data: data.loss || [] });

  return (
    <div className="flex gap-4 h-full min-h-[400px]">
      {['profit', 'loss'].map(key => {
        const summary = getSummary(key);
        // Determine if we should show the Net PL label based on totalNetPnl
        const showNetPl = summary.totalNetPnl !== 0;
        const sortedTableData = key === 'profit' ? sortedProfit : sortedLoss;
        const handleSort = key === 'profit' ? handleProfitSort : handleLossSort;
        const getSortIcon = key === 'profit' ? getProfitSortIcon : getLossSortIcon;

        return (
          <div key={key} className="flex-1 bg-slate-800/50 rounded-xl overflow-hidden border border-slate-700 flex flex-col min-h-0">
            <div className={`p-3 text-center font-bold text-white ${key === 'profit' ? 'bg-green-600' : 'bg-red-600'}`}>
              {key.toUpperCase()}
            </div>
            <div className="flex-1 overflow-auto">
              <table className="w-full text-sm text-slate-300">
                <thead className="bg-slate-900 sticky top-0 z-10 border-b border-slate-700">
                  <tr>
                    <th className="p-3 text-left cursor-pointer hover:bg-slate-800 transition" onClick={() => handleSort('username')}>
                      <div className="flex items-center gap-2">Username {getSortIcon('username')}</div>
                    </th>
                    <th className="p-3 text-right cursor-pointer hover:bg-slate-800 transition" onClick={() => handleSort('pnl')}>
                      <div className="flex items-center justify-end gap-2">P/L {getSortIcon('pnl')}</div>
                    </th>
                    <th className="p-3 text-right cursor-pointer hover:bg-slate-800 transition" onClick={() => handleSort('brokerage')}>
                      <div className="flex items-center justify-end gap-2">Brk {getSortIcon('brokerage')}</div>
                    </th>
                    <th className="p-3 text-right cursor-pointer hover:bg-slate-800 transition" onClick={() => handleSort('total')}>
                      <div className="flex items-center justify-end gap-2">Total {getSortIcon('total')}</div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sortedTableData?.map((item: any, i: number) => (
                    <tr key={i} onClick={() => item.userId && onUserClick(item.userId)} className="cursor-pointer hover:bg-slate-700 border-b border-slate-700">
                      <td className="p-3 truncate">{item.username}</td>
                      <td className="p-3 text-right">{(item.pnl || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</td>
                      <td className="p-3 text-right">{(item.brokerage || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</td>
                      <td className="p-3 text-right font-bold text-white">{(item.total || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-900 font-bold text-blue-400 sticky bottom-0 z-10 border-t border-slate-700">
                  <tr>
                    {key === 'profit' ? (
                      <>
                        <td className="p-3">
                          {showNetPl ? `Net PL: ${(summary.totalNetPnl || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : ""}
                        </td>
                        <td className="p-3 text-right">{(summary.totalPnl || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</td>
                        <td className="p-3 text-right">{(summary.totalBrokerage || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</td>
                        <td className="p-3 text-right">{(summary.netPnl || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</td>
                      </>
                    ) : (
                      <>
                        <td className="p-3">
                          {showNetPl ? `Net PL: ${(summary.totalNetPnl || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : ""}
                        </td>
                        <td className="p-3 text-right">{(summary.totalPnl || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</td>
                        <td className="p-3 text-right">{(summary.totalBrokerage || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</td>
                        <td className="p-3 text-right">{(summary.netPnl || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</td>
                      </>
                    )}
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const SummaryItem = ({ label, value, color, size = "lg" }: any) => {
  const isPositive = (value || 0) >= 0;
  const colorMap: any = {
    emerald: isPositive ? 'text-emerald-400' : 'text-red-400',
    blue: isPositive ? 'text-green-400' : 'text-red-400'
  };

  return (
    <div className="flex flex-col items-end">
      <div className={`font-mono font-bold tracking-tighter ${size === 'xl' ? 'text-3xl' : 'text-lg'} ${colorMap[color]}`}>
        ₹{(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
      </div>
      <div className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-300 dark:text-slate-200 mt-1">
        {label}
      </div>
    </div>
  );
};

export default Settlement;