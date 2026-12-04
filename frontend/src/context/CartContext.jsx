import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, resolveAssetUrl } from '../services/api';
import { useAuth } from './AuthContext';
import { useStore } from './StoreContext';
import { useToast } from './ToastContext';

const CartContext = createContext(null);

function mapCart(response, products) {
  const items = (response?.items || []).map((item) => {
    const product = products.find((entry) => entry.id === item.product_id);
    return {
      id: item.product_id,
      productId: item.product_id,
      restaurantId: item.restaurant_id,
      category: product?.category || '',
      name: item.name,
      image: resolveAssetUrl(item.image_url),
      unitPrice: Number(item.unit_price),
      price: Number(item.unit_price),
      quantity: item.quantity,
      lineId: `product-${item.product_id}`,
    };
  });
  return {
    items,
    subtotal: Number(response?.subtotal || 0),
    tax: Number(response?.tax || 0),
    delivery: Number(response?.delivery_fee || 0),
    discount: Number(response?.discount || 0),
    total: Number(response?.total || 0),
    coupon: response?.coupon_code || '',
    minimumOrder: Number(response?.minimum_order || 0),
    freeDeliveryThreshold: Number(response?.free_delivery_threshold || 0),
  };
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const { products, restaurants } = useStore();
  const showToast = useToast();
  const [cart, setCart] = useState(() => mapCart(null, products));
  const [coupons, setCoupons] = useState([]);
  const [savedItems, setSavedItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const refreshCoupons = useCallback(async () => {
    try {
      setCoupons(await api.coupons.list());
    } catch (error) {
      showToast(error.message, true);
    }
  }, [showToast]);

  const acceptCart = useCallback((response) => {
    setCart(mapCart(response, products));
  }, [products]);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart(mapCart(null, products));
      return;
    }
    setLoading(true);
    try {
      acceptCart(await api.cart.get());
    } catch (error) {
      showToast(error.message, true);
    } finally {
      setLoading(false);
    }
  }, [acceptCart, products, showToast, user]);

  useEffect(() => {
    if (authLoading) return;
    refreshCart();
  }, [authLoading, refreshCart]);

  useEffect(() => {
    refreshCoupons();
  }, [refreshCoupons]);

  const requireCustomer = useCallback(() => {
    if (!user) {
      showToast('Sign in to use your saved cart.', true);
      return false;
    }
    if (user.role !== 'customer') {
      showToast('Only customer accounts can place food orders.', true);
      return false;
    }
    return true;
  }, [showToast, user]);

  const addToCart = useCallback(async (id, customization = null) => {
    if (!requireCustomer()) return false;
    if (customization) {
      showToast('Custom food options are not configured for this menu item.', true);
      return false;
    }
    try {
      acceptCart(await api.cart.add(Number(id), 1));
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [acceptCart, requireCustomer, showToast]);

  const addComboToCart = useCallback(() => {
    showToast('Combo ordering is unavailable until a restaurant publishes a real combo.', true);
    return false;
  }, [showToast]);

  const removeFromCart = useCallback(async (lineId) => {
    if (!requireCustomer()) return false;
    const id = Number(String(lineId).replace('product-', ''));
    try {
      acceptCart(await api.cart.remove(id));
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [acceptCart, requireCustomer, showToast]);

  const changeQuantity = useCallback(async (lineId, change) => {
    if (!requireCustomer()) return false;
    const item = cart.items.find((entry) => entry.lineId === lineId || entry.id === lineId);
    if (!item) return false;
    const quantity = item.quantity + Number(change);
    try {
      acceptCart(quantity > 0
        ? await api.cart.update(item.id, quantity)
        : await api.cart.remove(item.id));
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [acceptCart, cart.items, requireCustomer, showToast]);

  const clearCart = useCallback(async () => {
    if (!requireCustomer()) return false;
    try {
      await api.cart.clear();
      await refreshCart();
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [refreshCart, requireCustomer, showToast]);

  const applyCoupon = useCallback(async (code) => {
    if (!requireCustomer()) return { success: false, message: 'Sign in to apply a coupon.' };
    try {
      acceptCart(await api.cart.applyCoupon(code.trim()));
      return { success: true, message: `${code.trim().toUpperCase()} applied.` };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }, [acceptCart, requireCustomer]);

  const removeCoupon = useCallback(async () => {
    if (!requireCustomer()) return false;
    try {
      acceptCart(await api.cart.removeCoupon());
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [acceptCart, requireCustomer, showToast]);

  const saveForLater = useCallback(async (lineId) => {
    const item = cart.items.find((entry) => entry.lineId === lineId);
    if (!item || !requireCustomer()) return;
    try {
      await api.wishlist.add(item.id);
      acceptCart(await api.cart.remove(item.id));
      showToast('Item moved to your wishlist.');
    } catch (error) {
      showToast(error.message, true);
    }
  }, [acceptCart, cart.items, requireCustomer, showToast]);

  const moveSavedToCart = useCallback(async (lineId) => {
    const id = Number(String(lineId).replace('product-', ''));
    if (!Number.isInteger(id) || !requireCustomer()) return false;
    try {
      acceptCart(await api.cart.add(id, 1));
      await api.wishlist.remove(id);
      showToast('Item moved back to your cart.');
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [acceptCart, requireCustomer, showToast]);

  const restoreItems = useCallback(async (restoredItems) => {
    if (!requireCustomer()) return false;
    try {
      for (const item of restoredItems) {
        await api.cart.add(Number(item.product_id ?? item.id), Number(item.quantity || 1));
      }
      await refreshCart();
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [refreshCart, requireCustomer, showToast]);

  const saveCoupon = useCallback(async (code, offer) => {
    if (!user || user.role !== 'admin') {
      return { success: false, message: 'Administrator access is required to manage coupons.' };
    }
    try {
      const payload = {
        code: code.trim().toUpperCase(),
        discount_type: offer.type,
        discount_value: Number(offer.value),
        minimum_order: Number(offer.minimum),
        expires_at: offer.expiry ? `${offer.expiry}T23:59:59Z` : null,
        is_active: true,
      };
      await api.admin.createCoupon(payload);
      setCoupons(await api.coupons.list());
      return { success: true, message: `${payload.code} saved.` };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }, [user]);

  const deleteCoupon = useCallback(async (code) => {
    if (!user || user.role !== 'admin') {
      showToast('Administrator access is required to manage coupons.', true);
      return;
    }
    const coupon = coupons.find((entry) => entry.code === code);
    if (!coupon) return;
    try {
      await api.admin.deleteCoupon(coupon.id);
      setCoupons(await api.coupons.list());
      await refreshCart();
    } catch (error) {
      showToast(error.message, true);
    }
  }, [coupons, refreshCart, showToast, user]);

  const restaurantIds = [...new Set(cart.items.map((item) => Number(item.restaurantId)))];
  const restaurantId = restaurantIds.length === 1 ? restaurantIds[0] : null;
  const minOrder = Number(restaurants.find((restaurant) => restaurant.id === restaurantId)?.minOrder || cart.minimumOrder || 0);
  const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const value = useMemo(() => ({
    ...cart,
    savedItems,
    couponError: '',
    coupons,
    refreshCoupons,
    itemCount,
    restaurantId,
    minOrder,
    tax: cart.tax,
    isMultiRestaurant: restaurantIds.length > 1,
    freeDeliveryProgress: cart.freeDeliveryThreshold
      ? Math.min(100, Math.round(cart.subtotal / cart.freeDeliveryThreshold * 100))
      : 0,
    loading,
    saveCoupon,
    deleteCoupon,
    addToCart,
    addComboToCart,
    restoreItems,
    removeFromCart,
    changeQuantity,
    clearCart,
    applyCoupon,
    removeCoupon,
    saveForLater,
    moveSavedToCart,
    refreshCart,
  }), [
    cart, savedItems, coupons, itemCount, restaurantId, minOrder, restaurantIds.length,
    loading, refreshCoupons, saveCoupon, deleteCoupon, addToCart, addComboToCart, restoreItems,
    removeFromCart, changeQuantity, clearCart, applyCoupon, removeCoupon,
    saveForLater, moveSavedToCart, refreshCart,
  ]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider.');
  return context;
}

