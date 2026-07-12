import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Wheat,
  Users,
  Store,
  ShoppingCart,
  TrendingUp,
  Landmark,
  Boxes,
  Settings as SettingsIcon,
  LogOut,
  Languages,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/auth';
import { setLanguage } from '@/i18n';
import { Button } from './ui/Button';

const nav = [
  { to: '/', key: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: '/purchases', key: 'nav.purchases', icon: ShoppingCart },
  { to: '/customers', key: 'nav.customers', icon: Users },
  { to: '/buyers', key: 'nav.buyers', icon: Store },
  { to: '/sales', key: 'nav.sales', icon: TrendingUp },
  { to: '/accounts', key: 'nav.accounts', icon: Landmark },
  { to: '/crops', key: 'nav.crops', icon: Wheat },
  { to: '/inventory', key: 'nav.inventory', icon: Boxes },
  { to: '/settings', key: 'nav.settings', icon: SettingsIcon },
];

export function Layout() {
  const { t, i18n } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();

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
          {nav.map((item) => (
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
