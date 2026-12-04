import { useMemo } from 'react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';

const comboNames = [
  'Burger + Cold Drink', 'Pizza + Garlic Bread', 'Burger + French Fries', 'Biryani + Raita',
  'Dosa + Filter Coffee', 'Family Feast', 'Student Meal', 'Party Combo',
  'South Indian Breakfast', 'North Indian Lunch', 'Momos Party Pack', 'Rolls Duo',
  'Pasta Evening', 'Chinese Treat', 'Healthy Lunch', 'Thali Special',
  'Paratha Breakfast', 'Chaat Night', 'Tandoori Platter', 'Kebab Feast',
  'Seafood Special', 'Bakery Brunch', 'Cake + Coffee', 'Ice Cream Celebration',
  'Dessert Duo', 'Coffee Break', 'Grill Party', 'Sandwich Meal',
  'Festival Combo', 'Weekend Family Box',
];

const combos = comboNames.map((name, index) => ({
  id: `combo-${index + 1}`,
  name,
  restaurantId: (index % 30) + 1,
  items: [
    index * 2 + 1,
    index * 2 + 2,
    ...([5, 12, 15, 17, 22, 25, 29].includes(index + 1) ? [index * 2 + 3] : []),
  ].filter((id) => id <= 250),
  discount: 0.12 + (index % 8) * 0.01,
  label: index < 5 ? 'Quick favourite' : index < 15 ? 'Best seller' : 'Limited offer',
}));

const money = (amount) => `₹${amount.toLocaleString('en-IN')}`;

export default function ComboOffers() {
  const { products } = useStore();
  const { addComboToCart } = useCart();
  const offers = useMemo(() => combos.map((combo) => {
    let items = combo.items.map((id) => products.find((product) => product.id === id))
      .filter((product) => product && product.restaurantId === combo.restaurantId);
    if (items.length < 2) {
      items = products.filter((product) => product.restaurantId === combo.restaurantId).slice(0, 2);
    }
    const original = items.reduce((sum, product) => sum + product.price, 0);
    const price = Math.round(original * (1 - combo.discount));
    return {
      ...combo,
      productIds: combo.items,
      items,
      original,
      price,
      savings: original - price,
      available: items.every((product) => product.available !== false),
    };
  }).filter((combo) => combo.items.length === combo.productIds.length), [products]);

  return (
    <section className="wrapper combo-section" id="combos">
      <div className="section-heading collection-heading">
        <div><span className="eyebrow">Good things come together</span><h2>Combo offers</h2>
          <p>More of what you love, bundled for a little less.</p></div>
      </div>
      <div className="combo-grid">
        {offers.map((combo) => (
          <article className="combo-card" key={combo.id}>
            <span className="combo-label">{combo.label}</span>
            <h3>{combo.name}</h3>
            <p>{combo.items.map((item) => item.name).join(' · ')}</p>
            <div className="combo-price"><strong>{money(combo.price)}</strong><del>{money(combo.original)}</del>
              <span>Save {money(combo.savings)}</span></div>
            <button className="btn btn-small" type="button" disabled={!combo.available} onClick={() => addComboToCart({
              ...combo,
              items: combo.productIds,
            })}>{combo.available ? 'Add combo to cart' : 'Temporarily unavailable'} <i className="fa-solid fa-arrow-right" /></button>
          </article>
        ))}
      </div>
    </section>
  );
}
