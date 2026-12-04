import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, resolveAssetUrl } from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const StoreContext = createContext(null);
const RECENT_KEY = 'foodie-recently-viewed';
const ORDER_STEPS = [
  'placed',
  'confirmed',
  'preparing',
  'ready_for_pickup',
  'picked_up',
  'out_for_delivery',
  'delivered',
];

function mapProduct(row) {
  const imageUrls = Array.isArray(row.image_urls) ? row.image_urls.map(resolveAssetUrl) : [];
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    categoryId: row.category_id,
    category: row.category_name || '',
    vegetarian: row.dietary_type === 'vegetarian' || row.dietary_type === 'vegan'
      ? true
      : row.dietary_type === 'non_vegetarian' ? false : undefined,
    name: row.name,
    description: row.description || '',
    price: Number(row.price),
    dietaryType: row.dietary_type || '',
    image: imageUrls[0] || '',
    gallery: imageUrls,
    available: row.is_available,
  };
}

function mapRestaurant(row) {
  return {
    id: row.id,
    name: row.name,
    cuisine: row.category_name || '',
    categoryId: row.category_id,
    description: row.description || '',
    address: row.address,
    city: row.city,
    contact: row.phone || '',
    isOpen: row.is_open,
    minOrder: Number(row.minimum_order || 0),
    image: '',
    banner: '',
    logo: '',
    gallery: [],
  };
}

function mapOrder(row, products) {
  const statusIndex = ORDER_STEPS.indexOf(row.status);
  return {
    id: row.id,
    orderNumber: row.order_number,
    restaurantId: row.restaurant_id,
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    cancellationReason: row.cancellation_reason,
    statusIndex: Math.max(statusIndex, 0),
    createdAt: row.created_at,
    subtotal: Number(row.subtotal),
    tax: Number(row.tax),
    discount: Number(row.discount),
    deliveryCharge: Number(row.delivery_fee),
    total: Number(row.total),
    items: row.items.map((item) => {
      const product = products.find((entry) => entry.id === item.product_id);
      return {
        id: item.product_id,
        name: item.product_name,
        unitPrice: Number(item.unit_price),
        quantity: item.quantity,
        image: product?.image || '',
        restaurantId: product?.restaurantId,
      };
    }),
    statusHistory: row.status_history || [],
  };
}

function readRecentIds() {
  try {
    const saved = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter((id) => Number.isInteger(Number(id))).map(Number).slice(0, 8) : [];
  } catch (error) {
    console.error('Could not read recently viewed product IDs.', error);
    return [];
  }
}

export function StoreProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const showToast = useToast();
  const [products, setProducts] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [foodCategories, setFoodCategories] = useState([]);
  const [restaurantCategories, setRestaurantCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState(readRecentIds);
  const [reviews, setReviews] = useState({});
  const [notifications, setNotifications] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountError, setAccountError] = useState('');

  const reloadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [restaurantRows, productRows, categoryRows, restaurantCategoryRows] = await Promise.all([
        api.restaurants.list({ limit: 100 }),
        api.products.list({ limit: 100 }),
        api.categories(),
        api.restaurantCategories(),
      ]);
      setRestaurants(restaurantRows.map(mapRestaurant));
      setProducts(productRows.map(mapProduct));
      setCategories([...new Set(categoryRows.map((row) => row.name))].sort());
      setFoodCategories(categoryRows);
      setRestaurantCategories(restaurantCategoryRows);
      setCatalogError('');
    } catch (error) {
      setCatalogError(error.message);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const reloadUserData = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setNotifications([]);
      setReviews({});
      setAccountError('');
      setAccountLoading(false);
      return;
    }
    setAccountLoading(true);
    try {
      const [orderRows, notificationRows] = await Promise.all([
        api.orders.list(),
        api.notifications.list(),
      ]);
      setOrders(orderRows.map((row) => mapOrder(row, products)));
      setNotifications(notificationRows.map((row) => ({
        id: row.id,
        title: row.title,
        message: row.message,
        read: row.is_read,
        createdAt: row.created_at,
      })));
      setAccountError('');
    } catch (error) {
      setAccountError(error.message);
    } finally {
      setAccountLoading(false);
    }
  }, [products, user]);

  useEffect(() => {
    reloadCatalog();
  }, [reloadCatalog]);

  useEffect(() => {
    if (authLoading) return;
    reloadUserData();
  }, [authLoading, reloadUserData]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentlyViewed.filter((id) =>
        products.some((product) => product.id === id))));
    } catch (error) {
      console.error('Could not save recently viewed product IDs.', error);
    }
  }, [products, recentlyViewed]);

  const trackProduct = useCallback((productId) => {
    if (!products.some((product) => product.id === Number(productId))) return;
    setRecentlyViewed((current) => [Number(productId), ...current.filter((id) => id !== Number(productId))].slice(0, 8));
  }, [products]);

  const createOrder = useCallback(async (details) => {
    try {
      const order = await api.orders.create(details);
      await reloadUserData();
      await reloadCatalog();
      return order;
    } catch (error) {
      showToast(error.message, true);
      return null;
    }
  }, [reloadCatalog, reloadUserData, showToast]);

  const cancelOrder = useCallback(async (orderId, reason = '') => {
    try {
      await api.orders.cancel(orderId, reason);
      await reloadUserData();
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [reloadUserData, showToast]);

  const updateOrderStatus = useCallback(async (orderId, requestedIndex, actorRole = 'admin') => {
    const order = orders.find((entry) => Number(entry.id) === Number(orderId));
    if (!order) {
      showToast('Order was not found.', true);
      return false;
    }
    const nextIndex = requestedIndex == null ? order.statusIndex + 1 : Number(requestedIndex);
    const nextStatus = ORDER_STEPS[nextIndex];
    if (!nextStatus) {
      showToast('That order status is not valid.', true);
      return false;
    }
    try {
      if (actorRole === 'delivery') await api.delivery.updateStatus(orderId, nextStatus);
      else await api.orders.updateStatus(orderId, nextStatus);
      await reloadUserData();
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [orders, reloadUserData, showToast]);

  const acceptDeliveryOrder = useCallback(async (orderId) => {
    try {
      await api.delivery.accept(orderId);
      await reloadUserData();
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [reloadUserData, showToast]);

  const rejectDeliveryOrder = useCallback(async (orderId) => {
    try {
      await api.delivery.reject(orderId);
      await reloadUserData();
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [reloadUserData, showToast]);

  const releaseDeliveryOrder = useCallback(async (orderId) => {
    try {
      await api.delivery.release(orderId);
      await reloadUserData();
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [reloadUserData, showToast]);

  const saveProduct = useCallback(async (product, imageFile = null) => {
    const payload = {
      restaurant_id: Number(product.restaurantId),
      category_id: product.categoryId ? Number(product.categoryId) : null,
      name: product.name,
      description: product.description || null,
      price: Number(product.price),
      dietary_type: product.dietaryType || (product.vegetarian === true ? 'vegetarian'
        : product.vegetarian === false ? 'non_vegetarian' : null),
      is_available: product.available !== false,
    };
    try {
      const saved = product.id
        ? await api.products.update(product.id, payload)
        : await api.products.create(payload);
      if (imageFile) await api.products.uploadImage(saved.id, imageFile);
      await reloadCatalog();
      return saved;
    } catch (error) {
      showToast(error.message, true);
      return null;
    }
  }, [reloadCatalog, showToast]);

  const deleteProduct = useCallback(async (productId) => {
    try {
      await api.products.remove(productId);
      setRecentlyViewed((current) => current.filter((id) => id !== Number(productId)));
      await reloadCatalog();
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [reloadCatalog, showToast]);

  const saveRestaurant = useCallback(async (restaurant) => {
    const payload = {
      name: restaurant.name,
      description: restaurant.description || null,
      phone: restaurant.contact || null,
      address: restaurant.address,
      city: restaurant.city,
      category_id: restaurant.categoryId ? Number(restaurant.categoryId) : null,
      minimum_order: Number(restaurant.minOrder || 0),
      ...(restaurant.isOpen === undefined ? {} : { is_open: Boolean(restaurant.isOpen) }),
    };
    try {
      const saved = restaurant.id
        ? await api.restaurants.update(restaurant.id, payload)
        : await api.restaurants.create(payload);
      await reloadCatalog();
      return saved;
    } catch (error) {
      showToast(error.message, true);
      return null;
    }
  }, [reloadCatalog, showToast]);

  const deleteRestaurant = useCallback(async (restaurantId) => {
    try {
      await api.restaurants.remove(restaurantId);
      await reloadCatalog();
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [reloadCatalog, showToast]);

  const loadProductReviews = useCallback(async (productId) => {
    try {
      const rows = await api.reviews.list(productId);
      const productReviews = rows.map((row) => ({
        ...row,
        name: row.customer_name,
        createdAt: row.created_at,
      }));
      setReviews((current) => ({ ...current, [productId]: productReviews }));
      return productReviews;
    } catch (error) {
      showToast(error.message, true);
      return [];
    }
  }, [showToast]);

  const addReview = useCallback(async (productId, review) => {
    try {
      await api.reviews.create(productId, { rating: review.rating, comment: review.comment });
      await loadProductReviews(productId);
      showToast('Your review has been saved.');
      return true;
    } catch (error) {
      showToast(error.message, true);
      return false;
    }
  }, [loadProductReviews, showToast]);

  const markNotificationsRead = useCallback(async () => {
    try {
      await api.notifications.markRead();
      setNotifications((current) => current.map((notification) => ({ ...notification, read: true })));
    } catch (error) {
      showToast(error.message, true);
    }
  }, [showToast]);

  const value = useMemo(() => ({
    products,
    restaurants,
    categories,
    foodCategories,
    restaurantCategories,
    orders,
    recentlyViewed: recentlyViewed.filter((id) => products.some((product) => product.id === id)),
    reviews,
    notifications,
    catalogLoading,
    catalogError,
    accountLoading,
    accountError,
    reloadCatalog,
    reloadUserData,
    createOrder,
    cancelOrder,
    updateOrderStatus,
    acceptDeliveryOrder,
    rejectDeliveryOrder,
    releaseDeliveryOrder,
    saveProduct,
    deleteProduct,
    saveRestaurant,
    deleteRestaurant,
    trackProduct,
    loadProductReviews,
    addReview,
    markNotificationsRead,
    orderSteps: ORDER_STEPS,
    currentUser: user,
  }), [
    products, restaurants, categories, foodCategories, restaurantCategories, orders, recentlyViewed, reviews, notifications, catalogLoading,
    catalogError, accountLoading, accountError, reloadCatalog, reloadUserData, createOrder, cancelOrder,
    updateOrderStatus, acceptDeliveryOrder, rejectDeliveryOrder, releaseDeliveryOrder,
    saveProduct, deleteProduct, saveRestaurant, deleteRestaurant, trackProduct,
    loadProductReviews, addReview, markNotificationsRead, user,
  ]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used inside StoreProvider.');
  return context;
}

