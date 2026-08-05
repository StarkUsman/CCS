import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { SettingsProvider } from './settings';
import { LicenseProvider } from './license';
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
import { DirectSales } from './pages/DirectSales';
import { Inventory } from './pages/Inventory';
import { InventoryHistory } from './pages/InventoryHistory';
import { SettingsPage } from './pages/SettingsPage';
import { Users } from './pages/Users';
import { Permissions } from './pages/Permissions';
import { AuditLog } from './pages/AuditLog';
import { Reports } from './pages/reports/Reports';
import { ReceiptPrint } from './pages/print/ReceiptPrint';
import { LedgerStatement } from './pages/print/LedgerStatement';
import { BuyerStatement } from './pages/print/BuyerStatement';
import { AccountStatement } from './pages/print/AccountStatement';
import { SaleReceiptPrint } from './pages/print/SaleReceiptPrint';
import { InventoryHistoryPrint } from './pages/print/InventoryHistoryPrint';
import { PageLoader } from './components/ui/Spinner';

function Protected({ children }: { children: React.ReactNode }) {
  const { isAuthed, loadingUser } = useAuth();
  if (!isAuthed) return <Navigate to="/login" replace />;
  if (loadingUser) return <PageLoader />;
  return (
    <SettingsProvider>
      <LicenseProvider>{children}</LicenseProvider>
    </SettingsProvider>
  );
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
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
          path="/print/buyer-ledger/:id"
          element={
            <Protected>
              <BuyerStatement />
            </Protected>
          }
        />
        <Route
          path="/print/account-ledger/:id"
          element={
            <Protected>
              <AccountStatement />
            </Protected>
          }
        />
        <Route
          path="/print/sale-receipt/:id"
          element={
            <Protected>
              <SaleReceiptPrint />
            </Protected>
          }
        />
        <Route
          path="/print/inventory/:cropId"
          element={
            <Protected>
              <InventoryHistoryPrint />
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
          <Route path="/direct-sales" element={<DirectSales />} />
          <Route path="/crops" element={<Crops />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/inventory/:cropId" element={<InventoryHistory />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/reports/:tab" element={<Reports />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route
            path="/users"
            element={
              <RequireAdmin>
                <Users />
              </RequireAdmin>
            }
          />
          <Route
            path="/permissions"
            element={
              <RequireAdmin>
                <Permissions />
              </RequireAdmin>
            }
          />
          <Route
            path="/audit-log"
            element={
              <RequireAdmin>
                <AuditLog />
              </RequireAdmin>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
