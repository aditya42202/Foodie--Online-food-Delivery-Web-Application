import { Link } from 'react-router-dom';
import FoodImage from './FoodImage';

export default function RestaurantCard({ restaurant }) {
  return (
    <article className="order-card restaurant-card">
      <div className="card-image"><Link to={`/restaurants/${restaurant.id}`}><FoodImage src={restaurant.banner || restaurant.image}
        fallbackSrc={restaurant.gallery?.[0] || restaurant.logo} alt={`${restaurant.name} restaurant`} /></Link>
      </div>
      <div className="card-meta"><h3><Link to={`/restaurants/${restaurant.id}`}>{restaurant.name}</Link></h3></div>
      <p className="card-description">{restaurant.cuisine}</p>
      <div className="card-footer"><span>{restaurant.city}</span></div>
      <p className={`field-help${restaurant.isOpen === false ? ' restaurant-closed' : ''}`}>{restaurant.isOpen === false ? 'Closed now' : 'Open now'}</p>
    </article>
  );
}
