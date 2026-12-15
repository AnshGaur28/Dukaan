import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { ButtonLink, EmptyState, PageLoader } from '../../components/ui';
import { selectIsReady, selectUser } from './authSlice';

/** Only paths of this shop. "//other.site" would lead away from it. */
export const getNextPath = (params) => {
  const next = params.get('next') ?? '/';
  return /^\/(?![/\\])/.test(next) ? next : '/';
};

export const RequireLogin = ({ admin = false }) => {
  const isReady = useSelector(selectIsReady);
  const user = useSelector(selectUser);
  const { pathname, search } = useLocation();
  if (!isReady) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  if (admin && user.role !== 'admin') return <EmptyState title="Only for the shop team" action={<ButtonLink to="/">Go to the shop</ButtonLink>}>Your account cannot open this page.</EmptyState>;
  return <Outlet />;
};

/** Login and registration. Whoever is already logged in goes straight on. */
export const GuestOnly = () => {
  const [params] = useSearchParams();
  const isReady = useSelector(selectIsReady);
  const user = useSelector(selectUser);
  if (!isReady) return <PageLoader />;
  return user ? <Navigate to={getNextPath(params)} replace /> : <Outlet />;
};
