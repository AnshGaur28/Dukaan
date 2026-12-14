import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { refreshSession } from '../../app/api';
import { cartApi } from '../cart/cartApi';
import { guestCartCleared } from '../cart/guestCartSlice';
import { MERGE_STATE } from '../cart/useCart';
import { useLiveNotifications } from '../notifications/useLiveNotifications';
import { selectUser } from './authSlice';

/** Everything that happens around a login. It shows nothing itself. */
const SessionEffects = () => {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const guestItems = useSelector((state) => state.guestCart);
  const [mergeCart] = cartApi.useMergeCartMutation(MERGE_STATE);
  const isMerging = useRef(false);

  useEffect(() => {
    dispatch(refreshSession());
  }, [dispatch]);

  useEffect(() => {
    if (!user || guestItems.length === 0 || isMerging.current) return;
    isMerging.current = true;
    mergeCart(guestItems.map(({ product, size, quantity }) => ({ product: product._id, size, quantity })))
      .unwrap()
      .then(() => dispatch(guestCartCleared()))
      .catch(() => {}) // They stay in this browser and move at the next login
      .finally(() => {
        isMerging.current = false;
      });
  }, [user, guestItems, mergeCart, dispatch]);

  useLiveNotifications(user?.id);
  return null;
};

export default SessionEffects;
