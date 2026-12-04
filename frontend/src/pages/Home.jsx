import { Link } from 'react-router-dom';
import Hero from '../components/Hero';
import MenuSection from '../components/MenuSection';
import RecentlyViewed from '../components/RecentlyViewed';
import PurchaseInsights from '../components/PurchaseInsights';
import RestaurantCollection from '../components/RestaurantCollection';
import { useStore } from '../context/StoreContext';

const imageFiles = import.meta.glob('../assets/images/*', { eager: true, query: '?url', import: 'default' });
const image = (name) => imageFiles[`../assets/images/${name}`];

export default function Home() {
  const { restaurants, catalogError, catalogLoading, reloadCatalog } = useStore();
  const openRestaurants = restaurants.filter((restaurant) => restaurant.isOpen !== false);

  return (
    <main>
      <Hero />
      <section className="services section-pad" id="services">
        <div className="wrapper">
          <div className="section-heading text-center">
            <span className="eyebrow">The Foodie way</span><h2>Good food, made easy</h2>
            <p>Browse restaurants and place an order with Foodie.</p>
          </div>
          <div className="service-grid">
            {[
              ['easy to order.jpg', 'Easy to order', 'Browse available menus and add items to your cart.'],
              ['best-quality.jpg', 'Restaurant menus', 'Explore food items and details published by restaurants.'],
              ['fast delivery.jpg', 'Order updates', 'Check the current status of your order from your account.'],
            ].map(([photo, title, description], index) => (
              <article className="service-card" key={title}>
                <img src={image(photo)} alt="" /><div><span className="service-number">0{index + 1}</span>
                  <h3>{title}</h3><p>{description}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <MenuSection compact />
      {catalogError ? <section className="wrapper product-collection" role="alert">
        <h2>Restaurants could not be loaded</h2><p>{catalogError}</p>
        <button className="btn btn-small" type="button" onClick={reloadCatalog}>Try again</button>
      </section> : catalogLoading ? <p className="wrapper menu-status" role="status">Loading restaurants…</p>
        : <RestaurantCollection eyebrow="Restaurants" title="Browse restaurants"
          description="Restaurants currently registered with Foodie."
          restaurants={openRestaurants.slice(0, 4)} />}
      <PurchaseInsights />
      <RecentlyViewed />
      <section className="app-section wrapper section-pad"><div className="app-banner">
        <div className="app-copy"><span className="eyebrow">Foodie, wherever you go</span><h2>Good things<br />are on the way.</h2>
          <p>Browse the current menu and order from a participating restaurant.</p>
          <Link className="btn" to="/menu">Browse the menu <i className="fa-solid fa-arrow-right" /></Link></div>
        <img src={image('mobile app.jpg')} alt="" />
      </div></section>
    </main>
  );
}
