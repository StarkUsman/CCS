import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { SettingsProvider } from './settings';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Crops } from './pages/Crops';
import { Customers } from './pages/Customers';
import { Purchases } from './pages/Purchases';
import { Ledger } from './pages/Ledger';
import { Accounts } from './pages/Accounts';
import { AccountLedger } from './pages/AccountLedger';
import { Buyers } from './pages/Buyers';
import { BuyerLedger } from './pages/BuyerLedger';
import { Sales } from './pages/Sales';
import { Inventory } from './pages/Inventory';
import { InventoryHistory } from './pages/InventoryHistory';
import { SettingsPage } from './pages/SettingsPage';
import { ReceiptPrint } from './pages/print/ReceiptPrint';
import { LedgerStatement } from './pages/print/LedgerStatement';

function Protected({ children }: { children: React.ReactNode }) {
  const { isAuthed } = useAuth();
  if (!isAuthed) return <Navigate to="/login" replace />;
  return <SettingsProvider>{children}</SettingsProvider>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />

        {/* Print views (standalone, still protected) */}
        <Route
          path="/print/receipt/:id"
          element={
            <Protected>
              <ReceiptPrint />
            </Protected>
          }
        />
        <Route
          path="/print/ledger/:id"
          element={
            <Protected>
              <LedgerStatement />
            </Protected>
          }
        />

        <Route
          element={
            <Protected>
              <Layout />
            </Protected>
          }
        >
          <Route path="/" element={<Dashboard />} />
          <Route path="/purchases" element={<Purchases />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/customers/:id/ledger" element={<Ledger />} />
          <Route path="/accounts" element={<Accounts />} />
          <Route path="/accounts/:id/ledger" element={<AccountLedger />} />
          <Route path="/buyers" element={<Buyers />} />
          <Route path="/buyers/:id/ledger" element={<BuyerLedger />} />
          <Route path="/sales" element={<Sales />} />
          <Route path="/crops" element={<Crops />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/inventory/:cropId" element={<InventoryHistory />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
