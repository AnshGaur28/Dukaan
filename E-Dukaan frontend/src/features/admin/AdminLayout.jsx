import { ChartColumn, History, Package, Shirt, Store, Users } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';
import { Logo } from '../../components/Logo';
import { NotificationBell } from '../notifications/NotificationBell';

const PAGES = [
  { to: '/admin', label: 'Overview', Icon: ChartColumn, end: true },
  { to: '/admin/orders', label: 'Orders', Icon: Package },
  { to: '/admin/products', label: 'Products', Icon: Shirt },
  { to: '/admin/users', label: 'Customers', Icon: Users },
  { to: '/admin/activity', label: 'Activity', Icon: History },
];

const AdminLayout = () => (
  <div className="min-h-dvh bg-mist lg:grid lg:grid-cols-[15rem_1fr]">
    <aside className="bg-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-line">
      <div className="flex h-16 items-center justify-between px-4 lg:px-5">
        <Link to="/admin" className="rounded-md"><Logo className="h-7" /></Link>
        <div className="flex items-center lg:hidden">
          <NotificationBell />
          <Link to="/" className="grid size-11 place-items-center rounded-md hover:bg-mist" aria-label="Open the shop"><Store className="size-5" aria-hidden="true" /></Link>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-b border-line px-3 pb-2 lg:grid lg:border-0 lg:pt-2" aria-label="Manage the shop">
        {PAGES.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="flex items-center gap-3 rounded-md px-3 py-2 font-semibold whitespace-nowrap text-muted hover:bg-mist hover:text-ink aria-[current]:bg-ink aria-[current]:text-white">
            <Icon className="size-4.5 max-lg:hidden" aria-hidden="true" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto hidden items-center justify-between border-t border-line p-3 lg:flex">
        <Link to="/" className="flex items-center gap-3 rounded-md px-3 py-2 font-semibold hover:bg-mist"><Store className="size-4.5" aria-hidden="true" /> Open the shop</Link>
        <NotificationBell />
      </div>
    </aside>
    <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8"><Outlet /></main>
  </div>
);

export default AdminLayout;
