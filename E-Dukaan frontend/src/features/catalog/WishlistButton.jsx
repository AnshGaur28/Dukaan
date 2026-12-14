import { Heart } from 'lucide-react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { getErrorMessage } from '../../lib/errors';
import { useSetWishlistedMutation } from '../auth/authApi';
import { selectUser } from '../auth/authSlice';

export const WishlistButton = ({ product, className }) => {
  const user = useSelector(selectUser);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [setWishlisted, { isLoading }] = useSetWishlistedMutation();
  const isWishlisted = Boolean(user?.wishlist.includes(product._id));

  const toggle = async () => {
    if (!user) return navigate(`/login?next=${encodeURIComponent(pathname + search)}`);
    try {
      await setWishlisted({ id: product._id, wishlisted: !isWishlisted }).unwrap();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={isLoading}
      aria-pressed={isWishlisted}
      aria-label={`Save ${product.title} to your wishlist`}
      className={`grid size-11 place-items-center rounded-full bg-white/90 hover:bg-white ${className}`}
    >
      <Heart className={`size-5 ${isWishlisted ? 'fill-brand text-brand' : ''}`} aria-hidden="true" />
    </button>
  );
};
