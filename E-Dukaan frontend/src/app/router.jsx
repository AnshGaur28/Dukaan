import { lazy } from 'react';
import { Outlet, ScrollRestoration, createBrowserRouter, useRouteError } from 'react-router';
import { Toaster } from 'sonner';
import ShopLayout from '../components/ShopLayout';
import { Button, ButtonLink, EmptyState } from '../components/ui';
import SessionEffects from '../features/auth/SessionEffects';
import SupportChat from '../features/support/SupportChat';
import { GuestOnly, RequireLogin } from '../features/auth/guards';
import HomePage from '../features/catalog/HomePage';
import ProductListPage from '../features/catalog/ProductListPage';
import ProductPage from '../features/catalog/ProductPage';

// The shop pages load at once. Everything else loads when somebody opens it.
const page = (load, name = 'default') => {
  const Page = lazy(() => load().then((module) => ({ default: module[name] })));
  return <Page />;
};
const auth = () => import('../features/auth/AuthPages');

const Root = () => (
  <>
    <SessionEffects />
    <SupportChat />
    <ScrollRestoration getKey={(location) => location.pathname + location.search} />
    <Outlet />
    <Toaster position="bottom-center" toastOptions={{ classNames: { toast: 'font-sans! text-sm!' } }} />
  </>
);

const NotFound = () => <EmptyState title="This page does not exist" action={<ButtonLink to="/">Go to the shop</ButtonLink>}>The address may be old or have a typo.</EmptyState>;

const Crashed = () => {
  const error = useRouteError();
  console.error(error);
  return <EmptyState title="Something broke" action={<Button onClick={() => window.location.reload()}>Reload the page</Button>}>Your cart is safe.</EmptyState>;
};

export const routes = [
  {
    element: <Root />,
    errorElement: <Crashed />,
    children: [
      {
        element: <ShopLayout />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/products', element: <ProductListPage /> },
          { path: '/products/:id', element: <ProductPage /> },
          { path: '/cart', element: page(() => import('../features/cart/CartPage')) },
          {
            element: <GuestOnly />,
            children: [
              { path: '/login', element: page(auth, 'LoginPage') },
              { path: '/register', element: page(auth, 'RegisterPage') },
            ],
          },
          { path: '/forgot-password', element: page(auth, 'ForgotPasswordPage') },
          { path: '/reset-password', element: page(auth, 'ResetPasswordPage') },
          { path: '/verify-email', element: page(auth, 'VerifyEmailPage') },
          { path: '/privacy', element: page(() => import('../features/legal/PrivacyPage')) },
          {
            element: <RequireLogin />,
            children: [
              { path: '/checkout', element: page(() => import('../features/orders/CheckoutPage')) },
              { path: '/orders', element: page(() => import('../features/orders/OrdersPage')) },
              { path: '/orders/:id', element: page(() => import('../features/orders/OrderPage')) },
              { path: '/orders/:id/payment', element: page(() => import('../features/orders/PaymentReturnPage')) },
              { path: '/wishlist', element: page(() => import('../features/account/WishlistPage')) },
              { path: '/account', element: page(() => import('../features/account/AccountPage')) },
            ],
          },
          { path: '*', element: <NotFound /> },
        ],
      },
      {
        path: '/admin',
        element: <RequireLogin admin />,
        children: [
          {
            element: page(() => import('../features/admin/AdminLayout')),
            children: [
              { index: true, element: page(() => import('../features/admin/OverviewPage')) },
              { path: 'orders', element: page(() => import('../features/admin/OrdersPage')) },
              { path: 'orders/:id', element: page(() => import('../features/admin/OrderPage')) },
              { path: 'products', element: page(() => import('../features/admin/ProductsPage')) },
              { path: 'products/new', element: page(() => import('../features/admin/ProductFormPage')) },
              { path: 'products/:id', element: page(() => import('../features/admin/ProductFormPage')) },
              { path: 'users', element: page(() => import('../features/admin/UsersPage')) },
              { path: 'activity', element: page(() => import('../features/admin/ActivityPage')) },
              { path: '*', element: <NotFound /> },
            ],
          },
        ],
      },
    ],
  },
];

export const createRouter = () => createBrowserRouter(routes);
