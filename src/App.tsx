import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { 
  Login,
  DashboardPage,
  Markets,
  Orders,
  Trades,
  Portfolio,
  Positions,
  UserList,
  UserDetails,
  ApiTestPage,
  SearchUser,
  FileUploadPage,
  ProfitLoss,
  IntradayHistory,
  RunSettlement,
  ScriptBufferLimit,
  ScriptMaster,
  TradeMarginPage,
  AdminMessages,
  CFMarginOnUsers,
  NotificationEvents
} from './pages'
import CreateNewUser from './pages/user-management/CreateNewUser'
import MarketWatch from './pages/dashboard/MarketWatch'
import LoginHistory from './pages/dashboard/LoginHistory'
import Groups from './pages/dashboard/Groups'
import UserWisePosition from './pages/reports/UserWisePosition'
import ManageTraders from './pages/reports/ManageTraders'
import DeletedTrades from './pages/reports/DeletedTrades'
import AccountSummary from './pages/reports/AccountSummary'
import TradeAccount from './pages/reports/TradeAccount'
import Settlement from './pages/reports/Settlement'
import UserWisePnlSummary from './pages/reports/UserWisePnlSummary'
import ScriptWisePnlSummary from './pages/reports/ScriptWisePnlSummary'
import AppLayout from './components/layout/AppLayout'
import ScrollToTop from './components/common/ScrollToTop'
import M2MReport from './pages/dashboard/M2MReport'
import WeeklyAdmin from './pages/dashboard/WeeklyAdmin'
import RejectionLog from './pages/dashboard/RejectionLog'
import UserSettingsChangePassword from './pages/dashboard/UserSettingsChangePassword'
import BillGenerate from './pages/reports/BillGenerate'
import AnalysisIPBased from './pages/dashboard/AnalysisIPBased'
import ExchangeSchedule from './pages/dashboard/ExchangeSchedule'
import ComingSoon from './pages/dashboard/ComingSoon'

const App: React.FC = () => {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="markets" element={<Markets />} />
          <Route path="market-watch" element={<MarketWatch />} />
          <Route path="login-history" element={<LoginHistory />} />
          <Route path="groups" element={<Groups />} />
          <Route path="profit-loss" element={<ProfitLoss />} />
          <Route path="intraday-history" element={<IntradayHistory />} />
          <Route path="m2mReport" element={<M2MReport />} />
          <Route path="weekly-admin" element={<WeeklyAdmin />} />
          <Route path="rejection-log" element={<RejectionLog />} />
          <Route path="change-password" element={<UserSettingsChangePassword />} />
          <Route path="orders" element={<Orders />} />
          <Route path="trades" element={<Trades />} />
          <Route path="positions" element={<Positions />} />
          <Route path="portfolio" element={<Portfolio />} />
          <Route path="user-list" element={<UserList />} />
          <Route path="user-details/:userId" element={<UserDetails />} />
          <Route path="create-user" element={<CreateNewUser />} />
          <Route path="search-user" element={<SearchUser />} />
          <Route path="api-test" element={<ApiTestPage />} />
          <Route path="user-position" element={<UserWisePosition />} />
          <Route path="manage-traders" element={<ManageTraders />} />
          <Route path="deleted-trades" element={<DeletedTrades />} />
          <Route path="account-summary" element={<AccountSummary />} />
          <Route path="userwise-pl-summary" element={<UserWisePnlSummary />} />
          <Route path="script-pl-summary" element={<ScriptWisePnlSummary />} />
          <Route path="trade-account" element={<TradeAccount />} />
          <Route path="settlement" element={<Settlement />} />
          <Route path="analysis-ip-based" element={<AnalysisIPBased />} />
          <Route path="exchange-schedule" element={<ExchangeSchedule />} />
          <Route path="file-upload" element={<FileUploadPage />} />
          <Route path="bill-generate" element={<BillGenerate />} />
          <Route path="run-settlement" element={<RunSettlement />} />
          <Route path="notification-events" element={<NotificationEvents />} />
          <Route path="script-buffer-limit" element={<ScriptBufferLimit />} />
          <Route path="script-master" element={<ScriptMaster />} />
          <Route path="trade-margin" element={<TradeMarginPage />} />
          <Route path="messages" element={<AdminMessages />} />
          <Route path="cf-margin-users" element={<CFMarginOnUsers />} />
          <Route path="*" element={<ComingSoon />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </>
  )
}

export default App
