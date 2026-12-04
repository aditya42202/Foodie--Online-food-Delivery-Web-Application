import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import CartDrawer from './components/CartDrawer';
import Footer from './components/Footer';
import Navbar from './components/Navbar';
import { CartProvider } from './context/CartContext';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider } from './context/StoreContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { WishlistProvider } from './context/WishlistContext';
import Cart from './pages/Cart';
import AddressBook from './pages/AddressBook';
import AdminDashboard from './pages/AdminDashboard';
import Checkout from './pages/Checkout';
import Home from './pages/Home';
import Login from './pages/Login';
import Menu from './pages/Menu';
import MyOrders from './pages/MyOrders';
import NotFound from './pages/NotFound';
import OrderTracking from './pages/OrderTracking';
import Offers from './pages/Offers';
import ProductDetails from './pages/ProductDetails';
import Profile from './pages/Profile';
import Signup from './pages/Signup';
import Support from './pages/Support';
import Wishlist from './pages/Wishlist';
import ProtectedRoute from './routes/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import Restaurants from './pages/Restaurants';
import RestaurantDetails from './pages/RestaurantDetails';
import DeliveryDashboard from './pages/DeliveryDashboard';
import AssignedOrders from './pages/AssignedOrders';
import DeliveryHistory from './pages/DeliveryHistory';
import DeliveryEarnings from './pages/DeliveryEarnings';
import CustomerDashboard from './pages/CustomerDashboard';
import RestaurantDashboard from './pages/RestaurantDashboard';

function RoutedApp() {
  const [cartOpen, setCartOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const location = useLocation();
  const simplePage = ['/login', '/signup', '/checkout', '/admin', '/delivery/login'].includes(location.pathname);

  useEffect(() => {
    if (!cartOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setCartOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.body.style.overflow = '';
    };
  }, [cartOpen]);

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0);
      return;
    }

    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const updateBackToTop = () => setShowBackToTop(window.scrollY > 500);
    window.addEventListener('scroll', updateBackToTop, { passive: true });
    return () => window.removeEventListener('scroll', updateBackToTop);
  }, []);

  return (
    <>
      {!simplePage && <Navbar onOpenCart={() => setCartOpen(true)} />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/index.html" element={<Home />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/restaurants" element={<Restaurants />} />
        <Route path="/restaurants/:id" element={<RestaurantDetails />} />
        <Route path="/product/:id" element={<ProductDetails />} />
        <Route path="/offers" element={<Offers />} />
        <Route path="/support" element={<Support />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/profile" element={<ProtectedRoute role="customer"><Profile /></ProtectedRoute>} />
        <Route path="/my-orders" element={<ProtectedRoute role="customer"><MyOrders /></ProtectedRoute>} />
        <Route path="/order-tracking/:id" element={<ProtectedRoute role="customer"><OrderTracking /></ProtectedRoute>} />
        <Route path="/address-book" element={<ProtectedRoute role="customer"><AddressBook /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/checkout" element={<ProtectedRoute role="customer"><Checkout /></ProtectedRoute>} />
        <Route path="/delivery/login" element={<Login />} />
        <Route path="/dashboard" element={<ProtectedRoute role="customer"><CustomerDashboard /></ProtectedRoute>} />
        <Route path="/restaurant/dashboard" element={<ProtectedRoute role="restaurant_owner"><RestaurantDashboard /></ProtectedRoute>} />
        <Route path="/delivery/dashboard" element={<ProtectedRoute role="delivery_partner"><DeliveryDashboard /></ProtectedRoute>} />
        <Route path="/delivery/assigned" element={<ProtectedRoute role="delivery_partner"><AssignedOrders /></ProtectedRoute>} />
        <Route path="/delivery/history" element={<ProtectedRoute role="delivery_partner"><DeliveryHistory /></ProtectedRoute>} />
        <Route path="/delivery/earnings" element={<ProtectedRoute role="delivery_partner"><DeliveryEarnings /></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      {!simplePage && <Footer />}
      {!simplePage && <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />}
      {!simplePage && <button className={`back-to-top floating-top${showBackToTop ? ' visible' : ''}`} type="button" aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><i className="fa-solid fa-arrow-up" /></button>}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <ThemeProvider>
            <AuthProvider>
              <StoreProvider>
                <CartProvider>
                  <WishlistProvider>
                    <RoutedApp />
                  </WishlistProvider>
                </CartProvider>
              </StoreProvider>
            </AuthProvider>
          </ThemeProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
