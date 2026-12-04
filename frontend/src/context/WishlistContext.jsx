import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const showToast = useToast();
  const [ids, setIds] = useState([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!user) {
      setIds([]);
      return;
    }
    setLoading(true);
    try {
      const response = await api.wishlist.get();
      setIds(response.product_ids);
    } catch (error) {
      showToast(error.message, true);
    } finally {
      setLoading(false);
    }
  }, [showToast, user]);

  useEffect(() => {
    if (authLoading) return;
    reload();
  }, [authLoading, reload]);

  const toggleWishlist = useCallback(async (id) => {
    if (!user) {
      showToast('Sign in to save food items to your wishlist.', true);
      return false;
    }
    try {
      const response = ids.includes(id)
        ? await api.wishlist.remove(id)
        : await api.wishlist.add(id);
      setIds(response.product_ids);
      showToast(ids.includes(id) ? 'Removed from your wishlist.' : 'Added to your wishlist.');
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [ids, showToast, user]);

  const value = useMemo(() => ({ ids, toggleWishlist, loading, reload }), [ids, toggleWishlist, loading, reload]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) throw new Error('useWishlist must be used inside WishlistProvider.');
  return context;
}

