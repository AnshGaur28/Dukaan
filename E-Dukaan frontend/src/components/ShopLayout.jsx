import { Dialog, DialogBackdrop, DialogPanel, Menu as Dropdown, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { Heart, LogOut, Menu, Package, Search, ShoppingBag, SlidersHorizontal, User, X } from 'lucide-react';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, NavLink, Outlet, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useLogoutMutation } from '../features/auth/authApi';
import { selectIsReady, selectUser } from '../features/auth/authSlice';
import { useCart } from '../features/cart/useCart';
import { useCategoriesQuery, useShopConfigQuery } from '../features/catalog/catalogApi';
import { NotificationBell } from '../features/notifications/NotificationBell';
import { openChat } from '../features/support/chat';
import { getErrorMessage } from '../lib/errors';
import { plural } from '../lib/format';
import { Logo } from './Logo';

const iconButton = 'relative grid size-11 place-items-center rounded-md hover:bg-mist';

const SearchForm = ({ className, onDone }) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const current = params.get('search') ?? '';

  const submit = (event) => {
    event.preventDefault();
    const search = new FormData(event.currentTarget).get('search').trim();
    if (search) navigate(`/products?search=${encodeURIComponent(search)}`);
    onDone?.();
  };

  return (
    <form role="search" onSubmit={submit} className={`relative ${className}`}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        key={current}
        type="search"
        name="search"
        defaultValue={current}
        aria-label="Search products"
        placeholder="Search yellow dress, cotton kurta…"
        className="h-11 w-full rounded-md bg-mist pr-3 pl-9 placeholder:text-muted focus:bg-white focus:ring-1 focus:ring-ink focus:outline-none"
      />
    </form>
  );
};

const AccountMenu = ({ user }) => {
  const [logout] = useLogoutMutation();
  const navigate = useNavigate();
  const leave = () =>
    logout()
      .unwrap()
      .then(() => navigate('/'))
      .catch((error) => toast.error(getErrorMessage(error)));
  const item = 'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left data-focus:bg-mist';

  return (
    <Dropdown>
      <MenuButton className={iconButton} aria-label="Your account">
        <span className="grid size-8 place-items-center rounded-full bg-marigold text-sm font-bold">{user.firstName[0].toUpperCase()}</span>
      </MenuButton>
      <MenuItems anchor="bottom end" className="z-40 w-60 rounded-lg border border-line bg-white p-2 shadow-lg focus:outline-none">
        <div className="px-3 pt-1 pb-2">
          <p className="truncate font-semibold">{user.firstName} {user.lastName}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
        {user.role === 'admin' && (
          <MenuItem>
            <Link to="/admin" className={item}><SlidersHorizontal className="size-4" aria-hidden="true" /> Manage the shop</Link>
          </MenuItem>
        )}
        <MenuItem>
          <Link to="/orders" className={item}><Package className="size-4" aria-hidden="true" /> Orders</Link>
        </MenuItem>
        <MenuItem>
          <Link to="/wishlist" className={item}><Heart className="size-4" aria-hidden="true" /> Wishlist</Link>
        </MenuItem>
        <MenuItem>
          <Link to="/account" className={item}><User className="size-4" aria-hidden="true" /> Profile and addresses</Link>
        </MenuItem>
        <MenuItem>
          <button type="button" className={item} onClick={leave}>
            <LogOut className="size-4" aria-hidden="true" /> Log out
          </button>
        </MenuItem>
      </MenuItems>
    </Dropdown>
  );
};

const CartLink = () => {
  const { count } = useCart();
  return (
    <Link to="/cart" className={iconButton} aria-label={`Cart, ${plural(count, 'item')}`}>
      <ShoppingBag className="size-5" aria-hidden="true" />
      {count > 0 && (
        <span className="absolute top-1 right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-deep px-1 text-xs font-bold text-white tabular-nums">{count}</span>
      )}
    </Link>
  );
};

const MobileMenu = ({ open, onClose, categories }) => (
  <Dialog open={open} onClose={onClose} className="relative z-50 lg:hidden">
    <DialogBackdrop transition className="fixed inset-0 bg-ink/50 transition-opacity duration-200 data-closed:opacity-0" />
    <DialogPanel transition className="fixed inset-y-0 left-0 flex w-[min(22rem,88vw)] flex-col gap-6 bg-white p-5 transition-transform duration-200 data-closed:-translate-x-full">
      <div className="flex items-center justify-between">
        <Logo />
        <button type="button" onClick={onClose} className={iconButton} aria-label="Close menu"><X className="size-5" aria-hidden="true" /></button>
      </div>
      <SearchForm onDone={onClose} />
      <nav className="grid gap-1 text-2xl font-bold" aria-label="Categories">
        {categories.map((category) => (
          <Link key={category._id} to={`/products?category=${category.name}`} onClick={onClose} className="rounded-md py-2">{category.label}</Link>
        ))}
        <Link to="/products" onClick={onClose} className="rounded-md py-2">Everything</Link>
      </nav>
    </DialogPanel>
  </Dialog>
);

const Header = () => {
  const [isMenuOpen, setMenuOpen] = useState(false);
  const user = useSelector(selectUser);
  const isReady = useSelector(selectIsReady);
  const { data: categories = [] } = useCategoriesQuery();
  const [params] = useSearchParams();
  const current = params.get('category');

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <div className="page flex h-16 items-center gap-2 sm:gap-4">
        <button type="button" className={`${iconButton} -ml-2 lg:hidden`} onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu className="size-5" aria-hidden="true" /></button>
        <Link to="/" className="shrink-0 rounded-md" aria-label="Dukaan, home"><Logo className="h-7 sm:h-8" /></Link>
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Categories">
          {categories.slice(0, 5).map((category) => (
            <Link
              key={category._id}
              to={`/products?category=${category.name}`}
              aria-current={current === category.name ? 'page' : undefined}
              className="rounded-md px-3 py-2 font-semibold underline-offset-8 hover:bg-mist aria-[current]:underline aria-[current]:decoration-brand aria-[current]:decoration-2"
            >
              {category.label}
            </Link>
          ))}
        </nav>
        <SearchForm className="ml-auto hidden w-full max-w-sm md:block" />
        <div className="ml-auto flex items-center md:ml-0">
          {user && <NotificationBell />}
          <CartLink />
          {user && <AccountMenu user={user} />}
          {isReady && !user && <NavLink to="/login" className="ml-1 rounded-md px-3 py-2 font-semibold hover:bg-mist">Log in</NavLink>}
        </div>
      </div>
      <MobileMenu open={isMenuOpen} onClose={() => setMenuOpen(false)} categories={categories} />
    </header>
  );
};

const Footer = () => {
  const { data: categories = [] } = useCategoriesQuery();
  const { data: config } = useShopConfigQuery();
  const link = 'rounded-sm underline-offset-4 hover:underline';
  return (
    <footer className="mt-20 bg-ink text-white">
      <div className="page grid gap-10 py-12 sm:grid-cols-3">
        <div>
          <Logo className="h-8" />
          <p className="mt-4 max-w-xs text-white/70">Everyday kurtas and dresses. Pay online or when your parcel arrives.</p>
        </div>
        <nav aria-label="Shop">
          <h2 className="mb-3 font-bold">Shop</h2>
          <ul className="grid gap-2 text-white/80">
            {categories.map((category) => (
              <li key={category._id}><Link className={link} to={`/products?category=${category.name}`}>{category.label}</Link></li>
            ))}
            <li><Link className={link} to="/products?sort=discount">Biggest discounts</Link></li>
          </ul>
        </nav>
        <nav aria-label="Your account">
          <h2 className="mb-3 font-bold">Your account</h2>
          <ul className="grid gap-2 text-white/80">
            <li><Link className={link} to="/orders">Orders</Link></li>
            <li><Link className={link} to="/wishlist">Wishlist</Link></li>
            <li><Link className={link} to="/account">Profile and addresses</Link></li>
            {config?.chat && <li><button type="button" className={link} onClick={openChat}>Chat with us</button></li>}
          </ul>
        </nav>
      </div>
      {/* The chat bubble stays in the corner, so the last line ends above it */}
      <div className={`page flex flex-wrap justify-between gap-3 border-t border-white/15 pt-5 text-sm text-white/60 ${config?.chat ? 'pb-24' : 'pb-5'}`}>
        <p>Dukaan, a portfolio project by Ansh Gaur</p>
        <Link className={link} to="/privacy">Privacy policy</Link>
      </div>
    </footer>
  );
};

const ShopLayout = () => (
  <div className="flex min-h-dvh flex-col">
    <a href="#main" className="sr-only z-50 rounded-md bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to the content</a>
    <Header />
    <main id="main" className="flex-1"><Outlet /></main>
    <Footer />
  </div>
);

export default ShopLayout;
