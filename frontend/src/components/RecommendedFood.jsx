import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import FoodCard from './FoodCard';

export default function RecommendedFood() {
  const { products } = useStore();
  const popular = [...products].sort((a, b) =>
    Number(b.popular) - Number(a.popular) || b.rating - a.rating).slice(0, 4);

  return (
    <section className="wrapper product-collection recommended-section">
      <div className="section-heading collection-heading"><div><span className="eyebrow">A few crowd-pleasers</span>
        <h2>Trending dishes</h2><p>Popular favourites picked from the Foodie menu.</p></div><Link to="/menu">See everything <i className="fa-solid fa-arrow-right" /></Link></div>
      <div className="card-list">{popular.map((product) => <FoodCard key={product.id} product={product} />)}</div>
    </section>
  );
}
