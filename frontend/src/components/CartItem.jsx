import { useCart } from '../context/CartContext';
import FoodImage from './FoodImage';

export default function CartItem({ item, product }) {
  const { changeQuantity, removeFromCart, saveForLater } = useCart();
  const name = item.name || product?.name;
  const image = product?.image || item.image;
  const unitPrice = Number(item.unitPrice ?? product?.price ?? 0);
  if (!name) return null;

  return (
    <article className="cart-item">
      <FoodImage src={image} fallbackSrc={product?.gallery?.find((entry) => entry !== image)}
        category={product?.category || item.category} alt={name} />
      <div>
        <h3>{name}</h3>
        <span className="cart-item-price">₹{(unitPrice * item.quantity).toLocaleString('en-IN')}</span>
        <div className="quantity-control" aria-label={`Quantity for ${name}`}>
          <button type="button" onClick={() => changeQuantity(item.lineId, -1)} aria-label="Decrease quantity">−</button>
          <span>{item.quantity}</span>
          <button type="button" onClick={() => changeQuantity(item.lineId, 1)} aria-label="Increase quantity">+</button>
        </div>
      </div>
      <button className="remove-item" type="button" onClick={() => removeFromCart(item.lineId)}
        aria-label={`Remove ${name} from cart`}>
        <i className="fa-regular fa-trash-can" aria-hidden="true" />
      </button>
      <button className="text-button" type="button" onClick={() => saveForLater(item.lineId)}>Save for later</button>
    </article>
  );
}
