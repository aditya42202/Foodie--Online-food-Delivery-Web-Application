import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import FoodCard from './FoodCard';

export default function RecentlyViewed() {
  const { products, recentlyViewed } = useStore();
  const items = recentlyViewed
    .map((id) => products.find((product) => product.id === id))
    .filter(Boolean);

  if (items.length === 0) return null;

  return (
    <section className="wrapper product-collection">
      <div className="section-heading collection-heading"><div><span className="eyebrow">Picked up where you left off</span>
        <h2>Recently viewed</h2><p>Your latest menu discoveries.</p></div><Link to="/menu">Explore the full menu <i className="fa-solid fa-arrow-right" /></Link></div>
      <div className="card-list">{items.map((product) => <FoodCard key={product.id} product={product} />)}</div>
    </section>
  );
}
