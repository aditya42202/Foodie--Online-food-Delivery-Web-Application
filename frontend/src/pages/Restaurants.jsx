import { useMemo, useState } from 'react';
import RestaurantCard from '../components/RestaurantCard';
import { useStore } from '../context/StoreContext';

export default function Restaurants() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [sort, setSort] = useState('name');
  const [visibleCount, setVisibleCount] = useState(12);
  const { restaurants, restaurantCategories, catalogLoading, catalogError, reloadCatalog } = useStore();
  const filtered = useMemo(() => restaurants.filter((restaurant) =>
    (category === 'All' || restaurant.categoryId === Number(category)) &&
    (!onlyOpen || restaurant.isOpen) &&
    `${restaurant.name} ${restaurant.cuisine} ${restaurant.address || ''} ${restaurant.city || ''}`
      .toLowerCase().includes(search.trim().toLowerCase())
  ).sort((a, b) => sort === 'minimum-order'
    ? a.minOrder - b.minOrder
    : a.name.localeCompare(b.name)),
  [category, onlyOpen, search, sort, restaurants]);
  const visible = filtered.slice(0, visibleCount);

  return (
    <main className="wrapper account-page">
      <div className="page-heading"><span className="eyebrow">Eat well, nearby</span><h1>Restaurants</h1>
        <p>Browse restaurants registered with Foodie.</p></div>
      <div className="menu-tools">
        <div className="search-field"><label className="visually-hidden" htmlFor="restaurant-search">Search restaurants</label>
          <i className="fa-solid fa-magnifying-glass" /><input id="restaurant-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search restaurant or city" /></div>
        <label className="sort-control" htmlFor="restaurant-category"><span>Category</span><select id="restaurant-category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="All">All categories</option>{restaurantCategories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label className="sort-control" htmlFor="restaurant-sort"><span>Sort by</span><select id="restaurant-sort" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="name">Name</option><option value="minimum-order">Minimum order</option>
        </select></label>
        <label className="sort-control"><input type="checkbox" checked={onlyOpen} onChange={(event) => setOnlyOpen(event.target.checked)} /> Open now</label>
      </div>
      <p className="menu-status" aria-live="polite">Showing {visible.length} of {filtered.length} restaurants.</p>
      {catalogError ? <div className="empty-state" role="alert"><h3>Restaurants could not be loaded</h3><p>{catalogError}</p>
        <button className="btn btn-small" type="button" onClick={reloadCatalog}>Try again</button></div>
        : catalogLoading ? <p className="menu-status" role="status">Loading restaurants…</p>
          : visible.length ? <div className="card-list">{visible.map((restaurant) => <RestaurantCard key={restaurant.id} restaurant={restaurant} />)}</div>
            : <div className="empty-state"><span>🍽️</span><h3>No restaurants found</h3><p>Try a different search or category.</p></div>}
      {visible.length < filtered.length && <button className="btn btn-small load-more-button" type="button"
        onClick={() => setVisibleCount((count) => count + 12)}>Load more restaurants</button>}
    </main>
  );
}
