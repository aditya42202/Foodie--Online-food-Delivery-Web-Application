import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { useWishlist } from '../context/WishlistContext';
import CategoryFilter from './CategoryFilter';
import FoodCard from './FoodCard';
import SearchBar from './SearchBar';

export default function MenuSection({ wishlistOnly = false, compact = false }) {
  const { ids } = useWishlist();
  const [category, setCategory] = useState('All');
  const [diet, setDiet] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('name');
  const [restaurantId, setRestaurantId] = useState('All');
  const [priceRange, setPriceRange] = useState('All');
  const { products, restaurants, catalogLoading, catalogError, reloadCatalog } = useStore();
  const pageSize = compact ? 4 : 12;
  const [visibleCount, setVisibleCount] = useState(pageSize);

  // Memoize the combined filter and sort so it only recalculates when an input changes.
  const filteredProducts = useMemo(() => {
    const filtered = products.filter((product) =>
      (!wishlistOnly || ids.includes(product.id)) &&
      (category === 'All' || product.category === category) &&
      (restaurantId === 'All' || product.restaurantId === Number(restaurantId)) &&
      (diet === 'all' || (diet === 'veg' ? product.vegetarian === true : product.vegetarian === false)) &&
      (priceRange === 'All' ||
        (priceRange === 'under200' && product.price < 200) ||
        (priceRange === '200400' && product.price >= 200 && product.price <= 400) ||
        (priceRange === 'over400' && product.price > 400)) &&
      (product.available !== false) &&
      `${product.name} ${product.description || ''} ${restaurants.find((restaurant) => restaurant.id === product.restaurantId)?.name || ''}`
        .toLowerCase().includes(search.trim().toLowerCase()));

    return filtered.sort((a, b) => {
      if (sort === 'price-low') return a.price - b.price;
      if (sort === 'price-high') return b.price - a.price;
      if (sort === 'name') return a.name.localeCompare(b.name);
      return 0;
    });
  }, [category, restaurantId, diet, priceRange, search, sort, wishlistOnly, ids, products, restaurants]);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [pageSize, category, restaurantId, diet, priceRange, search, sort, wishlistOnly, ids]);

  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const resetFilters = () => {
    setCategory('All');
    setDiet('all');
    setSearch('');
    setSort('name');
    setRestaurantId('All');
    setPriceRange('All');
  };
  const title = wishlistOnly ? 'Your saved favourites' : compact ? 'Find your new favourite' : 'Explore the menu';
  return (
    <section className={`menu-section section-pad wrapper${compact ? '' : ' standalone-menu'}`} id={compact ? 'menu' : undefined}>
      <div className="section-heading menu-heading">
        <div>
          <span className="eyebrow">{wishlistOnly ? 'Saved with love' : 'Made for your cravings'}</span>
          <h2>{title}</h2>
          <p>{wishlistOnly ? 'All the dishes you have saved in one place.' : 'Fresh picks, big flavours, and a little something for everyone.'}</p>
        </div>
        <label className="sort-control" htmlFor={compact ? 'home-sort-select' : 'sort-select'}>
          <span>Sort by</span>
          <select id={compact ? 'home-sort-select' : 'sort-select'} value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort menu items">
            <option value="name">Name: A to Z</option><option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option><option value="name">Name: A to Z</option>
          </select>
        </label>
      </div>
      <div className="menu-tools">
        <SearchBar value={search} onChange={setSearch} />
        <CategoryFilter category={category} setCategory={setCategory} diet={diet} setDiet={setDiet} />
        <label className="sort-control" htmlFor={compact ? 'home-restaurant' : 'menu-restaurant'}><span>Restaurant</span>
          <select id={compact ? 'home-restaurant' : 'menu-restaurant'} value={restaurantId} onChange={(event) => setRestaurantId(event.target.value)}>
            <option value="All">All restaurants</option>{restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}
          </select></label>
        <label className="sort-control" htmlFor={compact ? 'home-price' : 'menu-price'}><span>Price</span>
          <select id={compact ? 'home-price' : 'menu-price'} value={priceRange} onChange={(event) => setPriceRange(event.target.value)}>
            <option value="All">All prices</option><option value="under200">Under ₹200</option><option value="200400">₹200–₹400</option><option value="over400">Over ₹400</option>
          </select></label>
      </div>
      <div className="menu-status" aria-live="polite">
        {wishlistOnly
          ? `Showing ${visibleProducts.length} of ${filteredProducts.length} saved ${filteredProducts.length === 1 ? 'favourite' : 'favourites'}.`
          : `Showing ${visibleProducts.length} of ${filteredProducts.length} matching dishes.`}
      </div>
      {catalogError ? <div className="empty-state" role="alert"><h3>Menu could not be loaded</h3><p>{catalogError}</p>
        <button className="btn btn-small" type="button" onClick={reloadCatalog}>Try again</button></div>
        : catalogLoading ? <p className="menu-status" role="status">Loading menu…</p>
        : visibleProducts.length > 0 ? (
        <div className="card-list">{visibleProducts.map((product) => <FoodCard key={product.id} product={product} />)}</div>
      ) : (
        <div className="empty-state products-empty">
          <span>🍽️</span><h3>{wishlistOnly && ids.length === 0 ? 'Your wishlist is empty' : 'No dishes found'}</h3>
          <p>{wishlistOnly && ids.length === 0 ? 'Tap the heart on a dish to save it here.' : 'Try a different search or category.'}</p>
          <button className="btn btn-small reset-filters" type="button" onClick={resetFilters}>Clear filters</button>
        </div>
      )}
      {visibleProducts.length < filteredProducts.length && <button className="btn btn-small load-more-button" type="button"
        onClick={() => setVisibleCount((count) => count + pageSize)}>Load more dishes</button>}
      {compact && <Link className="menu-full-link" to="/menu">Explore the full menu <i className="fa-solid fa-arrow-right" /></Link>}
    </section>
  );
}
