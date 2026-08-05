import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Wheat,
  Users,
  Store,
  ShoppingCart,
  TrendingUp,
  Repeat,
  Landmark,
  Boxes,
  BarChart3,
  Settings as SettingsIcon,
  UserCog,
  ShieldCheck,
  History,
  LogOut,
  Languages,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/auth';
import { setLanguage } from '@/i18n';
import type { PermissionModule } from '@/types';
import { Button } from './ui/Button';
import { LicenseBanner } from './LicenseBanner';

// `module` gates visibility by the caller's view permission; `admin` items show only to admins.
// Items with neither are always visible to any signed-in user.
type NavItem = {
  to: string;
  key: string;
  icon: React.ElementType;
  end?: boolean;
  module?: PermissionModule;
  admin?: boolean;
};

const nav: NavItem[] = [
  { to: '/', key: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: '/purchases', key: 'nav.purchases', icon: ShoppingCart, module: 'purchases' },
  { to: '/customers', key: 'nav.customers', icon: Users, module: 'customers' },
  { to: '/buyers', key: 'nav.buyers', icon: Store, module: 'buyers' },
  { to: '/sales', key: 'nav.sales', icon: TrendingUp, module: 'sales' },
  { to: '/direct-sales', key: 'nav.directSales', icon: Repeat, module: 'directSales' },
  { to: '/accounts', key: 'nav.accounts', icon: Landmark, module: 'accounts' },
  { to: '/crops', key: 'nav.crops', icon: Wheat, module: 'crops' },
  { to: '/inventory', key: 'nav.inventory', icon: Boxes, module: 'inventory' },
  { to: '/reports', key: 'nav.reports', icon: BarChart3, module: 'reports' },
  { to: '/users', key: 'nav.users', icon: UserCog, admin: true },
  { to: '/permissions', key: 'nav.permissions', icon: ShieldCheck, admin: true },
  { to: '/audit-log', key: 'nav.auditLog', icon: History, admin: true },
  { to: '/settings', key: 'nav.settings', icon: SettingsIcon },
];

export function Layout() {
  const { t, i18n } = useTranslation();
  const { logout, isAdmin, can } = useAuth();
  const navigate = useNavigate();

  const visibleNav = nav.filter((item) => {
    if (item.admin) return isAdmin;
    if (item.module) return can(item.module, 'view');
    return true;
  });

  const toggleLang = () => setLanguage(i18n.language === 'ur' ? 'en' : 'ur');
  const onLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen">
      <aside className="no-print flex w-56 flex-col bg-brand-700 text-white">
        <div className="px-5 py-4 text-lg font-bold">{t('app.title')}</div>
        <nav className="flex-1 space-y-1 px-2">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium',
                  isActive ? 'bg-white/20' : 'hover:bg-white/10',
                )
              }
            >
              <item.icon size={18} />
              {t(item.key)}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-1 p-2">
          <button
            onClick={toggleLang}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-white/10"
          >
            <Languages size={18} />
            {i18n.language === 'ur' ? 'English' : 'اردو'}
          </button>
          <button
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-white/10"
          >
            <LogOut size={18} />
            {t('nav.logout')}
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-x-hidden bg-gray-50">
        <div className="mx-auto max-w-6xl p-6">
          <LicenseBanner />
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function PageHeader({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold text-gray-800">{title}</h1>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

export { Button };
