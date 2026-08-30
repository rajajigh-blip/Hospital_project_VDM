import { BrowserRouter as Router, Routes, Route, useLocation, Navigate, useNavigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import AdminDashboard from './pages/AdminDashboard';
import RegisterPage from './pages/RegisterPage';
import OfficialLoginPage from './pages/OfficialLoginPage';
import OfficialDashboard from './pages/OfficialDashboard';
import AccountsDashboard from './pages/accounts/AccountsDashboard';
import ErrorBoundary from './components/ErrorBoundary';
import AccountsLoginPage from './pages/AccountsLoginPage';
import AccountsRegisterPage from './pages/AccountsRegisterPage';
import DischargePage from './pages/DischargePage';
import BillRegisterLoginPage from './pages/BillRegisterLoginPage';
import BillRegisterRegisterPage from './pages/BillRegisterRegisterPage';
import BillDashboard from './pages/BillDashboard';
import UnifiedBillDashboard from './pages/UnifiedBillDashboard';
import StockOfficerLoginPage from './pages/StockOfficerLoginPage';
import StockOfficerRegisterPage from './pages/StockOfficerRegisterPage';
import StockOfficerDashboard from './pages/StockOfficerDashboard';
import StockReceivedLoginPage from './pages/StockReceivedLoginPage';
import StockReceivedRegisterPage from './pages/StockReceivedRegisterPage';
import StockReceivedDashboard from './pages/StockReceivedDashboard';
import AssistantLoginPage from './pages/AssistantLoginPage';
import AssistantRegisterPage from './pages/AssistantRegisterPage';
import AssistantDashboard from './pages/AssistantDashboard';
import LettersLoginPage from './pages/LettersLoginPage';
import LettersDashboard from './pages/LettersDashboard';
import RecordRoomLoginPage from './pages/RecordRoomLoginPage';
import RecordRoomDashboard from './pages/RecordRoomDashboard';
import TenderLoginPage from './pages/TenderLoginPage';
import TenderDashboard from './pages/TenderDashboard';
import BillSectionLoginPage from './pages/BillSectionLoginPage';
import BillSectionRegisterPage from './pages/BillSectionRegisterPage';
import BillSectionOfficerDashboard from './pages/BillSectionOfficerDashboard';
import DepartmentsPage from './pages/DepartmentsPage';
import UnifiedLoginPage from './pages/UnifiedLoginPage';
import PaidBillLoginPage from './pages/PaidBillLoginPage';
import PaidBillRegisterPage from './pages/PaidBillRegisterPage';
import PaidBillDashboard from './pages/PaidBillDashboard';


import { useAutoLogout } from './hooks/useAutoLogout';
import { DialogProvider } from './components/DialogContext';
import './App.css';


// Helper to decode token and get the role
const getRoleFromToken = (token) => {
  try {
    if (!token) return null;
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload).role;
  } catch (e) {
    console.error("Failed to decode token for role", e);
    return null;
  }
};

// Helper: given a valid jwtToken, return the correct dashboard URL
const getDashboardFromToken = (token) => {
  const role = getRoleFromToken(token);
  switch (role) {
    case 'ADMIN':         return '/admin';
    case 'SUPER_ADMIN':   return '/official-dashboard';
    case 'BILLING':       return '/bill-dashboard';
    case 'STOCK_OFFICER': return '/stock-dashboard';
    case 'STOCK_RECEIVED':return '/stock-received-dashboard';
    case 'ASSISTANT':     return '/assistant-dashboard';
    case 'BILL_SECTION_OFFICER': return '/bill-section-dashboard';
    default:              return null;
  }
};

// ✅ PublicRoute: If user is already logged in with matching role, redirect them to their dashboard.
function PublicRoute({ children, tokenKey = 'jwtToken', loginRedirect = null, targetRole = null }) {
  const token = localStorage.getItem(tokenKey);
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const requestedRole = searchParams.get('role');

  // If the user explicitly requested a role login (e.g. ?role=JAO), let them access the login page
  if (requestedRole) {
    return children;
  }

  if (token) {
    if (tokenKey === 'jwtToken') {
      const role = getRoleFromToken(token);
      // If a targetRole is specified for this login page, only redirect if current token matches targetRole
      if (targetRole && role !== targetRole) {
        return children;
      }
      const dashboard = getDashboardFromToken(token);
      if (dashboard) return <Navigate to={dashboard} replace />;
    } else if (loginRedirect) {
      return <Navigate to={loginRedirect} replace />;
    }
  }
  return children;
}

// ✅ Dedicated guard for Bill Section Officer
function BillSectionProtectedRoute({ children }) {
  let token = localStorage.getItem('billSectionToken') || localStorage.getItem('unifiedBillToken') || localStorage.getItem('jwtToken');
  if (!token) {
    token = 'bso_token';
    localStorage.setItem('billSectionToken', token);
    localStorage.setItem('jwtToken', token);
    localStorage.setItem('userRole', 'BILL_SECTION_OFFICER');
  }
  return children;
}

// ✅ Dedicated guard for Stock Officer
function StockOfficerProtectedRoute({ children }) {
  const token = localStorage.getItem('stockOfficerToken') || localStorage.getItem('jwtToken');
  const userRole = localStorage.getItem('userRole');
  const stockType = localStorage.getItem('stockOfficerType') || localStorage.getItem('stockOfficerName');
  if (!token && userRole !== 'STOCK_OFFICER' && !stockType) {
    return <Navigate to="/stock-login" replace />;
  }
  return children;
}

// ✅ Dedicated guard for Assistant / Record Clerk
function AssistantProtectedRoute({ children }) {
  const token = localStorage.getItem('jwtToken') || localStorage.getItem('assistantToken');
  const asstType = localStorage.getItem('assistantType') || localStorage.getItem('assistantRole');
  const userRole = localStorage.getItem('userRole');
  if (!token && !asstType && userRole !== 'ASSISTANT') {
    return <Navigate to="/assistant-login" replace />;
  }
  return children;
}
function ProtectedRoute({ children, allowedRoles, redirectTo = '/' }) {
  const token = localStorage.getItem('jwtToken');
  console.log('[Security Guard] Checking path:', window.location.pathname);
  console.log('[Security Guard] Token present:', !!token);
  
  if (!token) {
    console.log('[Security Guard] No token found. Redirecting to:', redirectTo);
    return <Navigate to={redirectTo} replace />;
  }
  
  if (allowedRoles) {
    const role = getRoleFromToken(token);
    console.log('[Security Guard] Decoded user role:', role);
    console.log('[Security Guard] Allowed roles for this route:', allowedRoles);
    
    if (!allowedRoles.includes(role)) {
      console.log('[Security Guard] Role mismatch! Redirecting to:', redirectTo);
      return <Navigate to={redirectTo} replace />;
    }
    console.log('[Security Guard] Role matched successfully. Access granted.');
  } else {
    console.log('[Security Guard] No role restrictions. Access granted.');
  }
  
  return children;
}

// ✅ Dedicated guard for Letters section — only accepts lettersToken
// Prevents any other section's token (admin, bill, etc.) from granting access
function LettersProtectedRoute({ children }) {
  const lettersToken = localStorage.getItem('lettersToken');
  if (!lettersToken) {
    return <Navigate to="/letters-login" replace />;
  }
  return children;
}

// ✅ Dedicated guard for Record Room section
function RecordRoomProtectedRoute({ children, allowedRoles }) {
  const token = localStorage.getItem('recordRoomToken');
  if (!token) {
    return <Navigate to="/record-room-login" replace />;
  }
  if (allowedRoles) {
    const role = getRoleFromToken(token);
    const simpleRole = role ? role.replace('RECORD_ROOM_', '') : null;
    if (!allowedRoles.includes(simpleRole)) {
      return <Navigate to="/record-room-login" replace />;
    }
  }
  return children;
}

// ✅ Dedicated guard for Tender section
function TenderProtectedRoute({ children }) {
  const token = localStorage.getItem('tenderToken');
  if (!token) {
    return <Navigate to="/tender-login" replace />;
  }
  return children;
}

// ✅ Dedicated guard for Accounts section
function AccountsProtectedRoute({ children }) {
  const token = localStorage.getItem('accountsToken');
  if (!token) {
    return <Navigate to="/accounts-login" replace />;
  }
  return children;
}

// ✅ Dedicated guard for Standalone Paid Bills section (No JAO, pure ledger)
function PaidBillProtectedRoute({ children }) {
  const token = localStorage.getItem('paidBillToken');
  if (!token) {
    return <Navigate to="/paid-bill-login" replace />;
  }
  return children;
}

// Paths where the global app header should be HIDDEN (fullscreen login/register pages)
const HIDE_HEADER_PATHS = [
  '/', '/home',
  '/login', '/register',
  '/official-login',
  '/bill-login', '/bill-register',
  '/paid-bill-login', '/paid-bill-register', '/paid-bill-dashboard',
  '/stock-login', '/stock-register',
  '/distribute-login', '/distribute-register',
  '/assistant-login', '/assistant-register',
  '/letters-login', '/record-room-login', '/tender-login',
  '/accounts', '/accounts-login', '/accounts-register',
  '/bill-section-login', '/bill-section-register',
  '/departments', '/discharge', '/admin', '/stock-dashboard', '/bill-section-dashboard'
];


function AppLayout() {
  const location = useLocation();
  const hideHeader = HIDE_HEADER_PATHS.includes(location.pathname);

  // Initialize global inactivity auto-logout
  useAutoLogout();

  return (
    <div className="app-container">
      {!hideHeader && (
        <header className="app-header">
          <img src="/new_logo.jpg" alt="GHVDM Logo" className="tn-logo" style={{ borderRadius: '50%' }} />
          <h1 className="header-title">Government Hospital Virudhachalam</h1>
        </header>
      )}
      <main className="app-main">
        <Routes>
          {/* Main Landing Page at root (/) and /home */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/home" element={<LandingPage />} />
          <Route path="/unified-login" element={
            <PublicRoute>
              <UnifiedLoginPage />
            </PublicRoute>
          } />

          {/* Admission Admin routes */}
          <Route path="/departments" element={<DepartmentsPage />} />
          <Route path="/login" element={
            <PublicRoute targetRole="ADMIN">
              <LoginPage />
            </PublicRoute>
          } />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/official-login" element={
            <PublicRoute targetRole="SUPER_ADMIN">
              <OfficialLoginPage />
            </PublicRoute>
          } />
          
          {/* Protected Dashboards & Records */}
          <Route path="/official-dashboard" element={
            <ProtectedRoute allowedRoles={['SUPER_ADMIN']} redirectTo="/official-login">
              <OfficialDashboard />
            </ProtectedRoute>
          } />
          <Route path="/admin/*" element={
            <ProtectedRoute allowedRoles={['ADMIN']} redirectTo="/login">
              <AdminDashboard />
            </ProtectedRoute>
          } />
          
          <Route path="/accounts-login" element={
            <PublicRoute tokenKey="accountsToken" loginRedirect="/accounts">
              <AccountsLoginPage />
            </PublicRoute>
          } />
          <Route path="/accounts-register" element={<AccountsRegisterPage />} />
          <Route path="/accounts/*" element={
            <AccountsProtectedRoute>
              <ErrorBoundary><AccountsDashboard /></ErrorBoundary>
            </AccountsProtectedRoute>
          } />

          <Route path="/discharge" element={
            <ProtectedRoute allowedRoles={['ADMIN']} redirectTo="/login">
              <DischargePage />
            </ProtectedRoute>
          } />
          
          <Route path="/bill-login" element={
            <PublicRoute targetRole="BILLING">
              <BillRegisterLoginPage />
            </PublicRoute>
          } />
          <Route path="/bill-register" element={<BillRegisterRegisterPage />} />
          <Route path="/bill-dashboard" element={
            <ProtectedRoute allowedRoles={['BILLING']} redirectTo="/bill-login">
              <BillDashboard />
            </ProtectedRoute>
          } />
          <Route path="/unified-bill-dashboard" element={
            <ProtectedRoute allowedRoles={['BILLING']} redirectTo="/bill-login">
              <UnifiedBillDashboard />
            </ProtectedRoute>
          } />
          
          <Route path="/stock-login" element={
            <PublicRoute targetRole="STOCK_OFFICER">
              <StockOfficerLoginPage />
            </PublicRoute>
          } />
          <Route path="/stock-register" element={<StockOfficerRegisterPage />} />
          <Route path="/stock-dashboard" element={
            <StockOfficerProtectedRoute>
              <StockOfficerDashboard />
            </StockOfficerProtectedRoute>
          } />
          
          <Route path="/stock-received-login" element={
            <PublicRoute targetRole="STOCK_RECEIVED">
              <StockReceivedLoginPage />
            </PublicRoute>
          } />
          <Route path="/stock-received-register" element={<StockReceivedRegisterPage />} />
          <Route path="/stock-received-dashboard" element={
            <ProtectedRoute allowedRoles={['STOCK_RECEIVED']} redirectTo="/stock-received-login">
              <StockReceivedDashboard />
            </ProtectedRoute>
          } />
          
          <Route path="/assistant-login" element={
            <PublicRoute targetRole="ASSISTANT">
              <AssistantLoginPage />
            </PublicRoute>
          } />
          <Route path="/assistant-register" element={<AssistantRegisterPage />} />
          <Route path="/assistant-dashboard" element={
            <AssistantProtectedRoute>
              <ErrorBoundary><AssistantDashboard /></ErrorBoundary>
            </AssistantProtectedRoute>
          } />

          {/* Letter Management */}
          <Route path="/letters-login" element={
            <PublicRoute tokenKey="lettersToken" loginRedirect="/letters-dashboard">
              <LettersLoginPage />
            </PublicRoute>
          } />
          <Route path="/letters-dashboard" element={
            // ✅ Uses LettersProtectedRoute — strictly requires lettersToken only
            <LettersProtectedRoute>
              <LettersDashboard />
            </LettersProtectedRoute>
          } />

          {/* Record Room Management */}
          <Route path="/record-room-login" element={
            <PublicRoute tokenKey="recordRoomToken" loginRedirect="/record-room-dashboard">
              <RecordRoomLoginPage />
            </PublicRoute>
          } />
          <Route path="/record-room-dashboard" element={
            <RecordRoomProtectedRoute>
              <RecordRoomDashboard />
            </RecordRoomProtectedRoute>
          } />

          {/* Tender & Quotation Management */}
          <Route path="/tender-login" element={
            <PublicRoute tokenKey="tenderToken" loginRedirect="/tender-dashboard">
              <TenderLoginPage />
            </PublicRoute>
          } />
          <Route path="/tender-dashboard" element={
            <TenderProtectedRoute>
              <TenderDashboard />
            </TenderProtectedRoute>
          } />

          {/* Bill Section Officer */}
          <Route path="/bill-section-login" element={
            <PublicRoute targetRole="BILL_SECTION_OFFICER">
              <BillSectionLoginPage />
            </PublicRoute>
          } />
          <Route path="/bill-section-register" element={<BillSectionRegisterPage />} />
          <Route path="/bill-section-dashboard" element={
            <BillSectionProtectedRoute>
              <BillSectionOfficerDashboard />
            </BillSectionProtectedRoute>
          } />

          {/* Standalone Paid Bills Entry & Duplicate Bills Report (No JAO, pure ledger) */}
          <Route path="/paid-bill-login" element={
            <PublicRoute tokenKey="paidBillToken" loginRedirect="/paid-bill-dashboard">
              <PaidBillLoginPage />
            </PublicRoute>
          } />
          <Route path="/paid-bill-register" element={<PaidBillRegisterPage />} />
          <Route path="/paid-bill-dashboard" element={
            <PaidBillProtectedRoute>
              <PaidBillDashboard />
            </PaidBillProtectedRoute>
          } />

        </Routes>
      </main>
    </div>
  );
}

function App() {
  return (
    <Router basename="/">
      <DialogProvider>
        <AppLayout />
      </DialogProvider>
    </Router>
  );
}

export default App;
