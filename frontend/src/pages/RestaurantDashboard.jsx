import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import FoodImage from '../components/FoodImage';

const money = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
const emptyRestaurant = { name: '', description: '', phone: '', address: '', city: '', minimum_order: '0', category_id: '' };
const emptyProduct = { name: '', categoryId: '', description: '', price: '', dietaryType: '', available: true };

export default function RestaurantDashboard() {
  const { products, orders, orderSteps, updateOrderStatus, saveProduct, deleteProduct, reloadCatalog } = useStore();
  const showToast = useToast();
  const [restaurants, setRestaurants] = useState([]);
  const [restaurantCategories, setRestaurantCategories] = useState([]);
  const [foodCategoryRows, setFoodCategoryRows] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [restaurantId, setRestaurantId] = useState('');
  const [restaurantForm, setRestaurantForm] = useState(emptyRestaurant);
  const [newRestaurant, setNewRestaurant] = useState(false);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [editingProductId, setEditingProductId] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [ownRestaurants, stats, categories] = await Promise.all([
        api.owner.restaurants(),
        api.owner.dashboard(),
        api.restaurantCategories(),
      ]);
      setRestaurants(ownRestaurants);
      setDashboard(stats);
      setRestaurantCategories(categories);
      setRestaurantId((current) => ownRestaurants.some((row) => String(row.id) === current)
        ? current : ownRestaurants[0] ? String(ownRestaurants[0].id) : '');
      setError('');
      await reloadCatalog();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [reloadCatalog]);

  useEffect(() => { reload(); }, [reload]);

  const restaurant = restaurants.find((entry) => String(entry.id) === restaurantId);
  const restaurantProducts = products.filter((product) => Number(product.restaurantId) === Number(restaurantId));
  const restaurantOrders = orders.filter((order) => Number(order.restaurantId) === Number(restaurantId));

  useEffect(() => {
    if (!restaurantId) {
      setFoodCategoryRows([]);
      return;
    }
    let active = true;
    api.categories({ restaurant_id: Number(restaurantId) })
      .then((rows) => { if (active) setFoodCategoryRows(rows); })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [restaurantId]);

  useEffect(() => {
    if (!restaurant) return;
    setRestaurantForm({
      name: restaurant.name,
      description: restaurant.description || '',
      phone: restaurant.phone || '',
      address: restaurant.address,
      city: restaurant.city,
      minimum_order: String(restaurant.minimum_order),
      category_id: restaurant.category_id ? String(restaurant.category_id) : '',
    });
  }, [restaurant?.id, restaurant?.name, restaurant?.description, restaurant?.phone, restaurant?.address, restaurant?.city, restaurant?.minimum_order, restaurant?.category_id]);

  const saveRestaurantProfile = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (newRestaurant || !restaurant) {
        await api.restaurants.create({
          ...restaurantForm,
          minimum_order: Number(restaurantForm.minimum_order),
          category_id: restaurantForm.category_id ? Number(restaurantForm.category_id) : null,
        });
        setNewRestaurant(false);
        showToast('Restaurant created.');
      } else {
        await api.owner.updateRestaurant(restaurant.id, {
          ...restaurantForm,
          minimum_order: Number(restaurantForm.minimum_order),
          category_id: restaurantForm.category_id ? Number(restaurantForm.category_id) : null,
        });
        showToast('Restaurant profile saved.');
      }
      await reload();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleRestaurant = async () => {
    if (!restaurant) return;
    try {
      await api.owner.updateRestaurant(restaurant.id, { is_open: !restaurant.is_open });
      await reload();
      showToast(`${restaurant.name} availability updated.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const createFoodCategory = async (event) => {
    event.preventDefault();
    if (!restaurant) return;
    try {
      await api.createCategory(categoryName.trim(), restaurant.id);
      setCategoryName('');
      await reloadCatalog();
      showToast('Menu category created.');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const updateProductForm = (event) => {
    const { name, value, checked, type } = event.target;
    setProductForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const editProduct = (product) => {
    setEditingProductId(product.id);
    setProductForm({
      name: product.name,
      categoryId: product.categoryId ? String(product.categoryId) : '',
      description: product.description || '',
      price: String(product.price),
      dietaryType: product.dietaryType || '',
      available: product.available !== false,
    });
    setImageFile(null);
    setImagePreview(product.image || '');
  };

  const submitProduct = async (event) => {
    event.preventDefault();
    const price = Number(productForm.price);
    if (!restaurant || !productForm.name.trim() || !Number.isFinite(price) || price <= 0 ||
      (!editingProductId && !imageFile)) {
      setError('Provide a product name, positive price, and food image.');
      return;
    }
    setBusy(true);
    const saved = await saveProduct({
      ...(editingProductId ? { id: editingProductId } : {}),
      ...productForm,
      restaurantId: restaurant.id,
      categoryId: productForm.categoryId || null,
      price,
      dietaryType: productForm.dietaryType || null,
    }, imageFile);
    setBusy(false);
    if (!saved) return;
    setEditingProductId(null);
    setProductForm(emptyProduct);
    setImageFile(null);
    setImagePreview('');
    showToast(editingProductId ? 'Menu item updated.' : 'Menu item added.');
  };

  const changeOrderStatus = async (order) => {
    const index = orderSteps.indexOf(order.status) + 1;
    if (index <= 0 || index >= orderSteps.length) return;
    await updateOrderStatus(order.id, index, 'owner');
  };

  const toggleProductAvailability = async (product) => {
    await saveProduct({ ...product, available: product.available === false });
  };

  if (loading) return <main className="wrapper account-page"><p role="status">Loading restaurant workspace…</p></main>;
  if (error && !dashboard) return <main className="wrapper account-page"><div className="empty-state" role="alert">
    <p>{error}</p><button className="btn btn-small" type="button" onClick={reload}>Try again</button></div></main>;

  return <main className="wrapper account-page restaurant-dashboard">
    <div className="page-heading"><span className="eyebrow">Restaurant owner workspace</span><h1>{restaurant?.name || 'Your restaurants'}</h1>
      <p>Manage restaurants and menu records owned by your account.</p></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {restaurants.length > 1 && <div className="form-field"><label htmlFor="owner-restaurant-select">Restaurant</label>
      <select id="owner-restaurant-select" value={restaurantId} onChange={(event) => setRestaurantId(event.target.value)}>
        {restaurants.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></div>}
    {dashboard && <div className="admin-stats">
      <article className="admin-stat-card"><span>Completed sales</span><strong>{money(dashboard.completed_sales)}</strong></article>
      <article className="admin-stat-card"><span>Total orders</span><strong>{dashboard.orders}</strong></article>
      <article className="admin-stat-card"><span>Open orders</span><strong>{dashboard.open_orders}</strong></article>
      <article className="admin-stat-card"><span>Products</span><strong>{dashboard.products}</strong></article>
    </div>}
    <div className="customer-dashboard-grid">
      <section className="checkout-panel"><div className="admin-section-heading"><h2>Restaurant profile</h2>
        {restaurant && <button className="admin-action-button" type="button" onClick={toggleRestaurant}>{restaurant.is_open ? 'Close restaurant' : 'Open restaurant'}</button>}</div>
        {!restaurant && <button className="text-button" type="button" onClick={() => { setNewRestaurant(true); setRestaurantForm(emptyRestaurant); }}>Register a restaurant</button>}
        {(restaurant || newRestaurant) && <form onSubmit={saveRestaurantProfile}>
          <div className="form-field"><label htmlFor="owner-name">Restaurant name</label><input id="owner-name" required maxLength="120" value={restaurantForm.name} onChange={(event) => setRestaurantForm({ ...restaurantForm, name: event.target.value })} /></div>
          <div className="form-field"><label htmlFor="owner-description">Description</label><textarea maxLength="2000" id="owner-description" value={restaurantForm.description} onChange={(event) => setRestaurantForm({ ...restaurantForm, description: event.target.value })} /></div>
          <div className="form-field"><label htmlFor="owner-phone">Phone</label><input id="owner-phone" maxLength="32" value={restaurantForm.phone} onChange={(event) => setRestaurantForm({ ...restaurantForm, phone: event.target.value })} /></div>
          <div className="form-field"><label htmlFor="owner-address">Address</label><input id="owner-address" required minLength="5" maxLength="300" value={restaurantForm.address} onChange={(event) => setRestaurantForm({ ...restaurantForm, address: event.target.value })} /></div>
          <div className="form-field"><label htmlFor="owner-city">City</label><input id="owner-city" required maxLength="100" value={restaurantForm.city} onChange={(event) => setRestaurantForm({ ...restaurantForm, city: event.target.value })} /></div>
          <div className="form-field"><label htmlFor="owner-category">Restaurant category</label><select id="owner-category" value={restaurantForm.category_id} onChange={(event) => setRestaurantForm({ ...restaurantForm, category_id: event.target.value })}>
            <option value="">Uncategorized</option>{restaurantCategories.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></div>
          <div className="form-field"><label htmlFor="owner-minimum">Minimum order</label><input id="owner-minimum" type="number" min="0" step="0.01" value={restaurantForm.minimum_order} onChange={(event) => setRestaurantForm({ ...restaurantForm, minimum_order: event.target.value })} /></div>
          <button className="btn" type="submit" disabled={busy}>{busy ? 'Saving…' : newRestaurant ? 'Create restaurant' : 'Save profile'}</button>
        </form>}
      </section>
      <section className="checkout-panel"><div className="admin-section-heading"><h2>Order preparation</h2></div>
        {restaurantOrders.length ? restaurantOrders.slice(0, 20).map((order) => <article className="customer-order-row" key={order.id}>
          <div><strong>{order.orderNumber}</strong><small>{money(order.total)}</small></div><span>{order.status.replaceAll('_', ' ')}</span>
          {order.status !== 'cancelled' && orderSteps.indexOf(order.status) >= 0 && orderSteps.indexOf(order.status) < 3 &&
            <button className="admin-action-button" type="button" onClick={() => changeOrderStatus(order)}>Advance</button>}
        </article>) : <p className="field-help">No orders have been placed for this restaurant.</p>}
      </section>
    </div>
    {restaurant && <section className="checkout-panel"><div className="admin-section-heading"><h2>Menu and availability</h2></div>
      <form className="admin-product-form" onSubmit={createFoodCategory}><h3>Create menu category</h3>
        <div className="form-field"><label htmlFor="owner-category-name">Category name</label><input id="owner-category-name" required minLength="1" maxLength="80" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} /></div>
        <button className="admin-action-button" type="submit">Add category</button></form>
      <form className="admin-product-form" onSubmit={submitProduct}><h3>{editingProductId ? 'Edit menu item' : 'Add a menu item'}</h3>
        <div className="admin-form-grid">
          <div className="form-field"><label htmlFor="owner-food-name">Food name</label><input id="owner-food-name" name="name" required maxLength="120" value={productForm.name} onChange={updateProductForm} /></div>
          <div className="form-field"><label htmlFor="owner-food-category">Category</label><select id="owner-food-category" name="categoryId" value={productForm.categoryId} onChange={updateProductForm}>
            <option value="">Uncategorized</option>{foodCategoryRows.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></div>
          <div className="form-field"><label htmlFor="owner-food-price">Price</label><input id="owner-food-price" name="price" type="number" min="0.01" step="0.01" required value={productForm.price} onChange={updateProductForm} /></div>
          <div className="form-field"><label htmlFor="owner-food-diet">Dietary type</label><select id="owner-food-diet" name="dietaryType" value={productForm.dietaryType} onChange={updateProductForm}>
            <option value="">Not specified</option><option value="vegetarian">Vegetarian</option><option value="vegan">Vegan</option><option value="non_vegetarian">Non-vegetarian</option></select></div>
          <div className="form-field"><label htmlFor="owner-food-description">Description</label><textarea id="owner-food-description" name="description" maxLength="2000" value={productForm.description} onChange={updateProductForm} /></div>
          <div className="form-field"><label htmlFor="owner-food-image">Food image (JPEG, PNG, or WebP)</label><input id="owner-food-image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            if (file.size > 5 * 1024 * 1024) { setError('The selected image exceeds the 5 MB upload limit.'); return; }
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
          }} />{imagePreview && <img className="admin-image-preview" src={imagePreview} alt="Selected menu item" />}</div>
        </div>
        <div className="admin-checkbox-row"><label><input type="checkbox" name="available" checked={productForm.available} onChange={updateProductForm} /> Available to order</label></div>
        <div className="admin-form-actions"><button className="btn btn-small" type="submit" disabled={busy}>{busy ? 'Saving…' : editingProductId ? 'Save changes' : 'Add to menu'}</button>
          {editingProductId && <button className="admin-action-button" type="button" onClick={() => { setEditingProductId(null); setProductForm(emptyProduct); setImageFile(null); setImagePreview(''); }}>Cancel</button>}</div>
      </form>
      {restaurantProducts.length ? <div className="admin-product-list">{restaurantProducts.map((product) => <article className="admin-product" key={product.id}>
        <FoodImage src={product.image} alt={product.name} /><div><strong>{product.name}</strong><small>{product.category || 'Uncategorized'} · {money(product.price)}</small></div>
        <span className={`status-pill${product.available === false ? ' paused' : ''}`}>{product.available === false ? 'Unavailable' : 'Available'}</span>
        <div className="admin-product-actions"><button className="admin-action-button" type="button" onClick={() => editProduct(product)}>Edit</button>
          <button className="admin-action-button" type="button" onClick={() => toggleProductAvailability(product)}>{product.available === false ? 'Enable' : 'Pause'}</button>
          <button className="admin-action-button admin-delete-button" type="button" onClick={() => deleteProduct(product.id)}>Delete</button></div>
      </article>)}</div> : <div className="empty-state"><h3>No menu items yet</h3><p>Create a category and add products for this restaurant.</p></div>}
    </section>}
  </main>;
}
