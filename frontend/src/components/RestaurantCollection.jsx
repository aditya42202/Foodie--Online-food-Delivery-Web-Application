import { Link } from 'react-router-dom';
import RestaurantCard from './RestaurantCard';

export default function RestaurantCollection({ eyebrow, title, description, restaurants }) {
  return (
    <section className="wrapper product-collection restaurant-collection">
      <div className="section-heading collection-heading"><div><span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2><p>{description}</p></div>
        <Link to="/restaurants">Explore restaurants <i className="fa-solid fa-arrow-right" /></Link></div>
      {restaurants.length
        ? <div className="card-list">{restaurants.map((restaurant) =>
          <RestaurantCard key={restaurant.id} restaurant={restaurant} />)}</div>
        : <div className="empty-state"><span>🍽️</span><h3>No restaurants available</h3>
          <p>There are no open restaurants to show right now.</p></div>}
    </section>
  );
}
