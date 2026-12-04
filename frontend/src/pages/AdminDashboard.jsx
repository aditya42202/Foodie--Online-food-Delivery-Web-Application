import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminNavbar from '../components/AdminNavbar';
import AdminSidebar from '../components/AdminSidebar';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import FoodImage from '../components/FoodImage';

const money = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
const emptyProduct = { name: '', restaurantId: '', categoryId: '', description: '', price: '', dietaryType: '', available: true };
const emptyCoupon = { code: '', discount_type: 'percent', discount_value: '', minimum_order: '0', expires_at: '' };
const roles = ['customer', 'restaurant_owner', 'delivery_partner', 'admin'];

export default function AdminDashboard() {
  const {
    orders, orderSteps, updateOrderStatus, products, saveProduct, deleteProduct,
    restaurants, saveRestaurant, reloadCatalog, reloadUserData, foodCategories,
  } = useStore();
  const { refreshCoupons } = useCart();
  const showToast = useToast();
  const [dashboard, setDashboard] = useState(null);
  const [users, setUsers] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyProduct);
  const [editingId, setEditingId] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [productError, setProductError] = useState('');
  const [couponForm, setCouponForm] = useState(emptyCoupon);
  const [couponError, setCouponError] = useState('');
  const [busy, setBusy] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [stats, userRows, couponRows] = await Promise.all([
        api.admin.dashboard(),
        api.admin.users(),
        api.admin.coupons(),
      ]);
      setDashboard(stats);
      setUsers(userRows);
      setCoupons(couponRows);
      setError('');
      await Promise.all([reloadCatalog(), reloadUserData()]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [reloadCatalog, reloadUserData]);

  useEffect(() => { reload(); }, [reload]);

  const orderRows = useMemo(() => orders.slice(0, 30), [orders]);
  const updateProductForm = (event) => {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const chooseImage = (event) => {
    const file = event.target.files?.[0] || null;
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProductError('Choose a JPEG, PNG, or WebP food image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProductError('The selected image exceeds the 5 MB upload limit.');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setProductError('');
  };

  const editProduct = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      restaurantId: String(product.restaurantId),
      categoryId: product.categoryId ? String(product.categoryId) : '',
      description: product.description || '',
      price: String(product.price),
      dietaryType: product.dietaryType || '',
      available: product.available !== false,
    });
    setImageFile(null);
    setImagePreview(product.image || '');
    setProductError('');
  };

  const submitProduct = async (event) => {
    event.preventDefault();
    const price = Number(form.price);
    if (!form.name.trim() || !form.restaurantId || !Number.isFinite(price) || price <= 0 ||
      (!editingId && !imageFile)) {
      setProductError('Provide a name, restaurant, positive price, and a real product image.');
      return;
    }
    setBusy('product');
    const saved = await saveProduct({
      ...(editingId ? { id: editingId } : {}),
      name: form.name.trim(),
      restaurantId: Number(form.restaurantId),
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      description: form.description.trim(),
      price,
      dietaryType: form.dietaryType || null,
      available: form.available,
    }, imageFile);
    setBusy('');
    if (!saved) {
      setProductError('The product could not be saved. Check the API error and try again.');
      return;
    }
    showToast(editingId ? 'Product updated.' : 'Product added.');
    setForm(emptyProduct);
    setEditingId(null);
    setImageFile(null);
    setImagePreview('');
    setProductError('');
  };

  const removeProduct = async (product) => {
    if (!window.confirm(`Delete ${product.name} from the product catalogue?`)) return;
    const removed = await deleteProduct(product.id);
    if (!removed) return;
    if (editingId === product.id) {
      setEditingId(null);
      setForm(emptyProduct);
      setImagePreview('');
      setImageFile(null);
    }
  };

  const submitCoupon = async (event) => {
    event.preventDefault();
    setCouponError('');
    setBusy('coupon');
    try {
      await api.admin.createCoupon({
        code: couponForm.code.trim().toUpperCase(),
        discount_type: couponForm.discount_type,
        discount_value: Number(couponForm.discount_value),
        minimum_order: Number(couponForm.minimum_order),
        expires_at: couponForm.expires_at ? `${couponForm.expires_at}T23:59:59Z` : null,
        is_active: true,
      });
      setCoupons(await api.admin.coupons());
      await reloadCatalog();
      await refreshCoupons();
      setCouponForm(emptyCoupon);
      showToast('Coupon created.');
    } catch (requestError) {
      setCouponError(requestError.message);
    } finally {
      setBusy('');
    }
  };

  const removeCoupon = async (coupon) => {
    if (!window.confirm(`Remove coupon ${coupon.code}?`)) return;
    try {
      await api.admin.deleteCoupon(coupon.id);
      setCoupons(await api.admin.coupons());
      await refreshCoupons();
      showToast(`${coupon.code} removed.`);
    } catch (requestError) {
      showToast(requestError.message, true);
    }
  };

  const updateUser = async (user, change) => {
    setBusy(`user-${user.id}`);
    try {
      if (change.role) await api.admin.updateUserRole(user.id, change.role);
      if (change.is_active !== undefined) await api.admin.setUserActive(user.id, change.is_active);
      setUsers(await api.admin.users());
    } catch (requestError) {
      showToast(requestError.message, true);
    } finally {
      setBusy('');
    }
  };

  const advanceOrder = async (order) => {
    const nextIndex = orderSteps.indexOf(order.status) + 1;
    if (nextIndex < 1 || nextIndex >= orderSteps.length) return;
    setBusy(`order-${order.id}`);
    await updateOrderStatus(order.id, nextIndex, 'admin');
    setBusy('');
  };

  const setRestaurantOpen = async (restaurant) => {
    const saved = await saveRestaurant({ ...restaurant, isOpen: restaurant.isOpen === false });
    if (saved) showToast(`${restaurant.name} availability updated.`);
  };

  return (
    <main className="admin-layout">
      <AdminSidebar />
      <div className="admin-content">
        <AdminNavbar />
        <div className="admin-main">
          {error && <div className="empty-state" role="alert"><p>{error}</p><button className="btn btn-small" type="button" onClick={reload}>Retry</button></div>}
          {loading && !dashboard ? <p role="status">Loading administrator data…</p> : <>
            <section id="overview" className="admin-stats" aria-label="Database-backed store overview">
              {[
                ['Customers', dashboard?.customers, 'fa-users'],
                ['Restaurants', dashboard?.restaurants, 'fa-store'],
                ['Products', dashboard?.products, 'fa-bowl-food'],
                ['Orders', dashboard?.orders, 'fa-receipt'],
                ['Captured revenue', money(dashboard?.revenue), 'fa-indian-rupee-sign'],
              ].map(([label, value, icon]) => <article className="admin-stat-card" key={label}>
                <span className="admin-stat-icon"><i className={`fa-solid ${icon}`} /></span><span>{label}</span><strong>{value ?? 0}</strong>
              </article>)}
            </section>

            <section className="admin-section" id="admin-orders">
              <div className="admin-section-heading"><div><span className="eyebrow">Database records</span><h2>Order management</h2></div><span>{orders.length} orders</span></div>
              {orderRows.length ? <div className="admin-table-wrap"><table className="admin-table">
                <thead><tr><th>Order</th><th>Date</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>{orderRows.map((order) => {
                  const nextIndex = orderSteps.indexOf(order.status) + 1;
                  return <tr key={order.id}><td>{order.orderNumber}</td><td>{new Date(order.createdAt).toLocaleDateString()}</td>
                    <td>{money(order.total)}</td><td>{order.status.replaceAll('_', ' ')}</td>
                    <td><button className="admin-action-button" type="button"
                      disabled={nextIndex < 1 || nextIndex >= orderSteps.length || busy === `order-${order.id}`}
                      onClick={() => advanceOrder(order)}>Advance</button></td></tr>;
                })}</tbody></table></div>
                : <div className="empty-state"><h3>No orders recorded</h3><p>Order records will appear here after customers check out.</p></div>}
            </section>

            <section className="admin-section" id="admin-products">
              <div className="admin-section-heading"><div><span className="eyebrow">Menu catalogue</span><h2>Product management</h2></div><span>{products.length} products</span></div>
              <form className="admin-product-form" onSubmit={submitProduct}>
                <h3>{editingId ? 'Edit product' : 'Add a product'}</h3>
                <div className="admin-form-grid">
                  <div className="form-field"><label htmlFor="admin-product-name">Name</label><input id="admin-product-name" name="name" required maxLength="120" value={form.name} onChange={updateProductForm} /></div>
                  <div className="form-field"><label htmlFor="admin-product-restaurant">Restaurant</label><select id="admin-product-restaurant" name="restaurantId" required value={form.restaurantId} onChange={(event) => {
                    setForm((current) => ({ ...current, restaurantId: event.target.value, categoryId: '' }));
                  }}><option value="">Select a restaurant</option>{restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}</select></div>
                  <div className="form-field"><label htmlFor="admin-product-category">Food category</label><select id="admin-product-category" name="categoryId" value={form.categoryId} onChange={updateProductForm}>
                    <option value="">Uncategorized</option>{foodCategories.filter((item) => item.restaurant_id === Number(form.restaurantId)).map((item) =>
                      <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
                  <div className="form-field"><label htmlFor="admin-product-price">Price</label><input id="admin-product-price" name="price" type="number" min="0.01" step="0.01" required value={form.price} onChange={updateProductForm} /></div>
                  <div className="form-field"><label htmlFor="admin-product-diet">Dietary type</label><select id="admin-product-diet" name="dietaryType" value={form.dietaryType} onChange={updateProductForm}>
                    <option value="">Not specified</option><option value="vegetarian">Vegetarian</option><option value="vegan">Vegan</option><option value="non_vegetarian">Non-vegetarian</option></select></div>
                  <div className="form-field admin-description-field"><label htmlFor="admin-product-description">Description</label><textarea id="admin-product-description" name="description" maxLength="2000" value={form.description} onChange={updateProductForm} /></div>
                  <div className="form-field"><label htmlFor="admin-product-image">Food image (JPEG, PNG, or WebP)</label>
                    <input id="admin-product-image" type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage} />
                    {imagePreview && <img className="admin-image-preview" src={imagePreview} alt="Selected product image" />}</div>
                </div>
                <div className="admin-checkbox-row"><label><input type="checkbox" name="available" checked={form.available} onChange={updateProductForm} /> Available to order</label></div>
                {productError && <p className="form-error" role="alert">{productError}</p>}
                <div className="admin-form-actions"><button className="btn btn-small" type="submit" disabled={busy === 'product'}>{busy === 'product' ? 'Saving…' : editingId ? 'Save product' : 'Add product'}</button>
                  {editingId && <button className="admin-action-button" type="button" onClick={() => { setEditingId(null); setForm(emptyProduct); setImageFile(null); setImagePreview(''); }}>Cancel</button>}</div>
              </form>
              {products.length ? <div className="admin-product-list">{products.map((product) => <article className="admin-product" key={product.id}>
                <FoodImage src={product.image} alt={product.name} />
                <div><strong>{product.name}</strong><small>{product.category || 'Uncategorized'} · {restaurants.find((entry) => entry.id === product.restaurantId)?.name || 'Restaurant'} · {money(product.price)}</small></div>
                <span className={`status-pill${product.available === false ? ' paused' : ''}`}>{product.available === false ? 'Unavailable' : 'Available'}</span>
                <div className="admin-product-actions"><button className="admin-action-button" type="button" onClick={() => editProduct(product)}>Edit</button>
                  <button className="admin-action-button" type="button" onClick={() => saveProduct({ ...product, available: product.available === false })}>{product.available === false ? 'Enable' : 'Pause'}</button>
                  <button className="admin-action-button admin-delete-button" type="button" onClick={() => removeProduct(product)}>Delete</button></div>
              </article>)}</div> : <div className="empty-state"><h3>No products recorded</h3><p>Add a product only after a restaurant and menu category exist.</p></div>}
            </section>

            <section className="admin-section" id="admin-restaurants">
              <div className="admin-section-heading"><div><span className="eyebrow">Restaurant operations</span><h2>Restaurant availability</h2></div><span>{restaurants.length} restaurants</span></div>
              {restaurants.length ? <div className="admin-product-list">{restaurants.map((restaurant) => <article className="admin-product" key={restaurant.id}>
                <div><strong>{restaurant.name}</strong><small>{restaurant.city} · minimum order {money(restaurant.minOrder)}</small></div>
                <span className={`status-pill${restaurant.isOpen === false ? ' paused' : ''}`}>{restaurant.isOpen === false ? 'Closed' : 'Open'}</span>
                <button className="admin-action-button" type="button" onClick={() => setRestaurantOpen(restaurant)}>{restaurant.isOpen === false ? 'Open restaurant' : 'Close restaurant'}</button>
              </article>)}</div> : <div className="empty-state"><h3>No restaurants recorded</h3><p>Restaurant records will appear here when owners register.</p></div>}
            </section>

            <section className="admin-section" id="admin-users">
              <div className="admin-section-heading"><div><span className="eyebrow">Account administration</span><h2>User management</h2></div><span>{users.length} accounts</span></div>
              {users.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Active</th><th>Manage</th></tr></thead>
                <tbody>{users.map((account) => <tr key={account.id}><td>{account.full_name}</td><td>{account.email}</td><td>
                  <select aria-label={`Role for ${account.email}`} value={account.role} disabled={busy === `user-${account.id}`}
                    onChange={(event) => updateUser(account, { role: event.target.value })}>{roles.map((role) => <option key={role} value={role}>{role.replaceAll('_', ' ')}</option>)}</select>
                </td><td>{account.is_active ? 'Yes' : 'No'}</td><td><button className="admin-action-button" type="button" disabled={busy === `user-${account.id}`}
                  onClick={() => updateUser(account, { is_active: !account.is_active })}>{account.is_active ? 'Deactivate' : 'Activate'}</button></td></tr>)}</tbody></table></div>
                : <div className="empty-state"><h3>No accounts recorded</h3><p>Registered accounts will appear here.</p></div>}
            </section>

            <section className="admin-section" id="admin-coupons">
              <div className="admin-section-heading"><div><span className="eyebrow">Store promotions</span><h2>Coupon management</h2></div><span>{coupons.length} coupons</span></div>
              <form className="admin-product-form" onSubmit={submitCoupon}><h3>Create coupon</h3>
                <div className="admin-form-grid">
                  <div className="form-field"><label htmlFor="coupon-code">Coupon code</label><input id="coupon-code" required minLength="3" maxLength="32" value={couponForm.code}
                    onChange={(event) => setCouponForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))} /></div>
                  <div className="form-field"><label htmlFor="coupon-type">Discount type</label><select id="coupon-type" value={couponForm.discount_type}
                    onChange={(event) => setCouponForm((current) => ({ ...current, discount_type: event.target.value }))}>
                    <option value="percent">Percentage</option><option value="amount">Fixed amount</option></select></div>
                  <div className="form-field"><label htmlFor="coupon-value">Discount value</label><input id="coupon-value" type="number" min="0.01" step="0.01"
                    max={couponForm.discount_type === 'percent' ? '100' : undefined} required value={couponForm.discount_value}
                    onChange={(event) => setCouponForm((current) => ({ ...current, discount_value: event.target.value }))} /></div>
                  <div className="form-field"><label htmlFor="coupon-minimum">Minimum order</label><input id="coupon-minimum" type="number" min="0" step="0.01" required value={couponForm.minimum_order}
                    onChange={(event) => setCouponForm((current) => ({ ...current, minimum_order: event.target.value }))} /></div>
                  <div className="form-field"><label htmlFor="coupon-expiry">Expiry (optional)</label><input id="coupon-expiry" type="date" value={couponForm.expires_at}
                    onChange={(event) => setCouponForm((current) => ({ ...current, expires_at: event.target.value }))} /></div>
                </div>
                {couponError && <p className="form-error" role="alert">{couponError}</p>}
                <button className="btn btn-small" type="submit" disabled={busy === 'coupon'}>{busy === 'coupon' ? 'Saving…' : 'Create coupon'}</button>
              </form>
              {coupons.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Code</th><th>Discount</th><th>Minimum</th><th>Expiry</th><th>Active</th><th>Action</th></tr></thead>
                <tbody>{coupons.map((coupon) => <tr key={coupon.id}><td>{coupon.code}</td><td>{coupon.discount_type === 'percent' ? `${coupon.discount_value}%` : money(coupon.discount_value)}</td>
                  <td>{money(coupon.minimum_order)}</td><td>{coupon.expires_at ? new Date(coupon.expires_at).toLocaleDateString() : 'No expiry'}</td><td>{coupon.is_active ? 'Yes' : 'No'}</td>
                  <td><button className="admin-action-button" type="button" onClick={() => removeCoupon(coupon)}>Remove</button></td></tr>)}</tbody></table></div>
                : <div className="empty-state"><h3>No coupons recorded</h3><p>Create a coupon to publish it in Offers.</p></div>}
            </section>
          </>}
        </div>
      </div>
    </main>
  );
}
