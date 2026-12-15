import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router';
import { selectIsReady, selectUser } from '../auth/authSlice';
import { useShopConfigQuery } from '../catalog/catalogApi';
import { loadChat, tellChat } from './chat';
import { useLazyChatIdentityQuery } from './supportApi';

/** The chat bubble in the corner. It is drawn by its own script, so nothing shows up here. */
const SupportChat = () => {
  const { data: config } = useShopConfigQuery();
  const chat = config?.chat;
  const hasChat = Boolean(chat);
  const isAdminArea = useLocation().pathname.startsWith('/admin');
  const isReady = useSelector(selectIsReady);
  const userId = useSelector(selectUser)?.id;
  const [getIdentity] = useLazyChatIdentityQuery();

  useEffect(() => {
    if (chat && !isAdminArea) loadChat(chat);
  }, [chat, isAdminArea]);

  useEffect(() => {
    tellChat(isAdminArea ? 'hide' : 'show');
  }, [isAdminArea]);

  useEffect(() => {
    if (!isReady) return undefined;
    if (!userId) {
      tellChat('setUser', null);
      return undefined;
    }
    if (!hasChat) return undefined;
    let isCurrent = true;
    getIdentity()
      .unwrap()
      .then((identity) => isCurrent && tellChat('setUser', identity))
      .catch(() => {}); // The chat still works, only without a name
    return () => {
      isCurrent = false;
    };
  }, [isReady, userId, hasChat, getIdentity]);

  return null;
};

export default SupportChat;
