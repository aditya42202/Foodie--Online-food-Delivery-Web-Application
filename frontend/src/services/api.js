const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://foodie-ldmk.onrender.com/api/v1'
).replace(/\/+$/, '');
const API_ORIGIN = new URL(API_BASE_URL).origin;
let accessToken = null;
let refreshRequest = null;

export class ApiError extends Error {
  constructor(message, statusCode = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = statusCode;
  }
}

export function setAccessToken(token) {
  accessToken = token || null;
}

export function resolveAssetUrl(url) {
  if (!url) return '';
  if (url.startsWith('/src/')) {
    return new URL(url, window.location.origin).href;
  }
  return new URL(url, `${API_ORIGIN}/`).href;
}

async function parseResponse(response) {
  if (response.status === 204) return null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return response.json();
  return response.text();
}

async function refreshAccessToken() {
  if (!refreshRequest) {
    refreshRequest = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    }).then(async (response) => {
      const data = await parseResponse(response);
      if (!response.ok) throw new ApiError(data?.detail || 'Your session has expired.', response.status);
      setAccessToken(data.access_token);
      return data;
    }).finally(() => {
      refreshRequest = null;
    });
  }
  return refreshRequest;
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers: suppliedHeaders = {},
    retryAuthentication = true,
  } = options;
  const headers = new Headers(suppliedHeaders);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  let requestBody = body;
  if (body !== undefined && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
    requestBody = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: requestBody,
      credentials: 'include',
    });
  } catch (error) {
    throw new ApiError('Foodie services could not be reached. Check the backend configuration and try again.');
  }
  if (response.status === 401 && retryAuthentication && accessToken &&
      !path.startsWith('/auth/')) {
    try {
      await refreshAccessToken();
      headers.set('Authorization', `Bearer ${accessToken}`);
      response = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers,
        body: requestBody,
        credentials: 'include',
      });
    } catch (error) {
      setAccessToken(null);
      throw error instanceof ApiError ? error : new ApiError('Your session has expired.', 401);
    }
  }
  const data = await parseResponse(response);
  if (!response.ok) {
    const message = typeof data === 'object' && data !== null
      ? data.detail || data.message
      : data;
    throw new ApiError(message || `Request failed (${response.status}).`, response.status);
  }
  return data;
}

const queryString = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  });
  const encoded = query.toString();
  return encoded ? `?${encoded}` : '';
};

export const api = {
  auth: {
    login: (credentials) => apiRequest('/auth/login', { method: 'POST', body: credentials, retryAuthentication: false }),
    register: (details) => apiRequest('/auth/register', { method: 'POST', body: details, retryAuthentication: false }),
    me: () => apiRequest('/auth/me'),
    update: (profile) => apiRequest('/auth/me', { method: 'PATCH', body: profile }),
    refresh: refreshAccessToken,
    logout: () => apiRequest('/auth/logout', { method: 'POST', retryAuthentication: false }),
    changePassword: (details) => apiRequest('/auth/change-password', { method: 'POST', body: details }),
  },
  restaurants: {
    list: (filters) => apiRequest(`/restaurants${queryString(filters)}`),
    get: (id) => apiRequest(`/restaurants/${id}`),
    create: (restaurant) => apiRequest('/restaurants', { method: 'POST', body: restaurant }),
    update: (id, restaurant) => apiRequest(`/restaurants/${id}`, { method: 'PATCH', body: restaurant }),
    remove: (id) => apiRequest(`/restaurants/${id}`, { method: 'DELETE' }),
  },
  products: {
    list: (filters) => apiRequest(`/products${queryString(filters)}`),
    get: (id) => apiRequest(`/products/${id}`),
    create: (product) => apiRequest('/products', { method: 'POST', body: product }),
    update: (id, product) => apiRequest(`/products/${id}`, { method: 'PATCH', body: product }),
    remove: (id) => apiRequest(`/products/${id}`, { method: 'DELETE' }),
    uploadImage: (id, file) => {
      const form = new FormData();
      form.append('file', file);
      return apiRequest(`/products/${id}/images`, { method: 'POST', body: form });
    },
  },
  cart: {
    get: () => apiRequest('/cart'),
    add: (product_id, quantity = 1) => apiRequest('/cart/items', { method: 'POST', body: { product_id, quantity } }),
    update: (product_id, quantity) => apiRequest(`/cart/items/${product_id}`, {
      method: 'PUT',
      body: { product_id, quantity },
    }),
    remove: (product_id) => apiRequest(`/cart/items/${product_id}`, { method: 'DELETE' }),
    clear: () => apiRequest('/cart', { method: 'DELETE' }),
    applyCoupon: (code) => apiRequest('/cart/coupon', { method: 'PUT', body: { code } }),
    removeCoupon: () => apiRequest('/cart/coupon', { method: 'DELETE' }),
  },
  wishlist: {
    get: () => apiRequest('/wishlist'),
    add: (product_id) => apiRequest('/wishlist/items', { method: 'POST', body: { product_id } }),
    remove: (product_id) => apiRequest(`/wishlist/items/${product_id}`, { method: 'DELETE' }),
  },
  coupons: {
    list: () => apiRequest('/coupons'),
  },
  addresses: {
    list: () => apiRequest('/addresses'),
    create: (address) => apiRequest('/addresses', { method: 'POST', body: address }),
    update: (id, address) => apiRequest(`/addresses/${id}`, { method: 'PUT', body: address }),
    remove: (id) => apiRequest(`/addresses/${id}`, { method: 'DELETE' }),
  },
  orders: {
    list: () => apiRequest('/orders'),
    get: (id) => apiRequest(`/orders/${id}`),
    create: (order) => apiRequest('/orders', { method: 'POST', body: order }),
    cancel: (id, reason) => apiRequest(`/orders/${id}/cancel`, {
      method: 'POST',
      body: reason ? { reason } : {},
    }),
    updateStatus: (id, status) => apiRequest(`/orders/${id}/status${queryString({ next_status: status })}`, {
      method: 'PATCH',
    }),
    invoice: (id) => apiRequest(`/orders/${id}/invoice`),
  },
  delivery: {
    getAvailability: () => apiRequest('/delivery/availability'),
    availability: (is_online) => apiRequest(`/delivery/availability${queryString({ is_online })}`, { method: 'PATCH' }),
    available: () => apiRequest('/delivery/available'),
    assigned: () => apiRequest('/delivery/assigned'),
    accept: (id) => apiRequest(`/delivery/${id}/accept`, { method: 'POST' }),
    reject: (id) => apiRequest(`/delivery/${id}/reject`, { method: 'POST' }),
    release: (id) => apiRequest(`/delivery/${id}/release`, { method: 'POST' }),
    updateStatus: (id, next_status) => apiRequest(`/delivery/${id}/status${queryString({ next_status })}`, {
      method: 'PATCH',
    }),
    history: () => apiRequest('/delivery/history'),
    earnings: () => apiRequest('/delivery/earnings'),
  },
  notifications: {
    list: () => apiRequest('/notifications'),
    markRead: () => apiRequest('/notifications/read', { method: 'POST' }),
  },
  reviews: {
    list: (product_id) => apiRequest(`/products/${product_id}/reviews`),
    mine: () => apiRequest('/reviews/mine'),
    create: (product_id, review) => apiRequest(`/products/${product_id}/reviews`, {
      method: 'POST',
      body: review,
    }),
  },
  owner: {
    dashboard: () => apiRequest('/owner/dashboard'),
    restaurants: () => apiRequest('/owner/restaurants'),
    updateRestaurant: (id, changes) => apiRequest(`/owner/restaurants/${id}`, {
      method: 'PATCH',
      body: changes,
    }),
    sales: () => apiRequest('/owner/sales'),
  },
  admin: {
    dashboard: () => apiRequest('/admin/dashboard'),
    users: () => apiRequest('/admin/users'),
    updateUserRole: (id, role) => apiRequest(`/admin/users/${id}/role`, { method: 'PATCH', body: { role } }),
    setUserActive: (id, is_active) => apiRequest(`/admin/users/${id}/active${queryString({ is_active })}`, { method: 'PATCH' }),
    restaurants: () => apiRequest('/admin/restaurants'),
    coupons: () => apiRequest('/admin/coupons'),
    createCoupon: (coupon) => apiRequest('/admin/coupons', { method: 'POST', body: coupon }),
    updateCoupon: (id, coupon) => apiRequest(`/admin/coupons/${id}`, { method: 'PUT', body: coupon }),
    deleteCoupon: (id) => apiRequest(`/admin/coupons/${id}`, { method: 'DELETE' }),
  },
  categories: (filters) => apiRequest(`/food-categories${queryString(filters)}`),
  createCategory: (name, restaurant_id) => apiRequest(`/food-categories${queryString({ name, restaurant_id })}`, { method: 'POST' }),
  restaurantCategories: () => apiRequest('/restaurant-categories'),
  paymentConfig: () => apiRequest('/payments/config'),
};

