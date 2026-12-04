import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import FoodCard from './FoodCard';

function ProductRow({ title, description, items }) {
  if (!items.length) return null;
  return (
    <section className="wrapper product-collection">
      <div className="section-heading collection-heading"><div><span className="eyebrow">Made for you</span>
        <h2>{title}</h2><p>{description}</p></div><Link to="/my-orders">View your orders <i className="fa-solid fa-arrow-right" /></Link></div>
      <div className="card-list">{items.map((product) => <FoodCard key={product.id} product={product} />)}</div>
    </section>
  );
}

export default function PurchaseInsights() {
  const { orders, products } = useStore();
  const latestItems = [];
  const counts = new Map();
  orders.filter((order) => order.status !== 'Cancelled').forEach((order) => order.items.forEach((item) => {
    const product = products.find((entry) => entry.id === Number(item.id));
    if (!product || item.kind === 'combo') return;
    counts.set(product.id, (counts.get(product.id) || 0) + Number(item.quantity || 0));
    if (!latestItems.some((entry) => entry.id === product.id)) latestItems.push(product);
  }));
  const recentlyPurchased = latestItems.slice(0, 4);
  const frequentlyOrdered = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([id]) => products.find((product) => product.id === id))
    .filter(Boolean);

  return <>
    <ProductRow title="Recently purchased" description="Pick up where your last order left off." items={recentlyPurchased} />
    <ProductRow title="Frequently ordered" description="Your most-loved Foodie favourites." items={frequentlyOrdered} />
  </>;
}
