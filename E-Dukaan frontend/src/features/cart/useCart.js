import { useDispatch, useSelector } from 'react-redux';
import { selectIsReady, selectUser } from '../auth/authSlice';
import { cartApi } from './cartApi';
import { MAX_PER_ITEM, guestItemAdded, guestItemChanged, guestItemRemoved, summarize } from './guestCartSlice';

// Shares the state of this request between components
export const MERGE_STATE = { fixedCacheKey: 'merge' };
const EMPTY = { items: [], count: 0, subtotal: 0, discount: 0, total: 0 };

/** The cart of the account, or the one in this browser for visitors. */
export const useCart = () => {
  const dispatch = useDispatch();
  const isReady = useSelector(selectIsReady);
  const user = useSelector(selectUser);
  const guestItems = useSelector((state) => state.guestCart);
  const { data, isLoading, error, refetch } = cartApi.useCartQuery(undefined, { skip: !user });
  const [addToCart, adding] = cartApi.useAddToCartMutation();
  const [setCartItem, setting] = cartApi.useSetCartItemMutation();
  const [removeCartItem, removing] = cartApi.useRemoveCartItemMutation();

  // Right after a login the visitor's cart first has to move to the account
  const [, merging] = cartApi.useMergeCartMutation(MERGE_STATE);
  const isMoving = Boolean(user) && guestItems.length > 0 && !merging.isError;

  const toKey = ({ product, size }) => ({ product: product._id, size });

  return {
    ...(user ? (data ?? EMPTY) : summarize(guestItems)),
    isLoading: !isReady || isLoading || isMoving,
    isChanging: adding.isLoading || setting.isLoading || removing.isLoading,
    error: user && !data ? error : undefined,
    refetch,

    add: async ({ product, size, quantity = 1 }) => {
      if (user) return addToCart({ product: product._id, size, quantity }).unwrap();
      const { _id, title, brand, color, imageUrl, price, discountedPrice, sizes } = product;
      const stock = sizes.find((item) => item.name === size)?.quantity ?? 0;
      return dispatch(
        guestItemAdded({
          product: { _id, title, brand, color, imageUrl, price, discountedPrice },
          size,
          quantity,
          maxQuantity: Math.min(stock, MAX_PER_ITEM),
        }),
      );
    },
    setQuantity: async (item, quantity) =>
      user ? setCartItem({ ...toKey(item), quantity }).unwrap() : dispatch(guestItemChanged({ ...item, quantity })),
    remove: async (item) => (user ? removeCartItem(toKey(item)).unwrap() : dispatch(guestItemRemoved(item))),
  };
};
