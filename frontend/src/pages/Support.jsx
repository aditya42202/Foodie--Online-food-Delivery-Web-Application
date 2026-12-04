import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

const faqs = [
  { question: 'Where can I track my order?', answer: 'Open My orders and select Track order to see its current status.' },
  { question: 'Can I cancel an order?', answer: 'Cancellation is available for eligible orders before preparation begins. Open My orders to check the order actions.' },
  { question: 'How do refunds work?', answer: 'Online payments are not enabled in checkout. Cash-on-delivery orders do not create an online payment or refund.' },
  { question: 'How do I contact support?', answer: 'A customer support ticket service is not configured for this application yet.' },
];

export default function Support() {
  const { orders } = useStore();
  return (
    <main className="wrapper support-page">
      <div className="page-heading"><span className="eyebrow">We're here to help</span><h1>Customer support</h1>
        <p>Find order guidance and account links.</p></div>
      <div className="support-layout">
        <section className="checkout-panel support-faq">
          <span className="eyebrow">Quick answers</span><h2>Frequently asked questions</h2>
          {faqs.map((faq) => <details className="support-faq-item" key={faq.question}>
            <summary>{faq.question}</summary><p>{faq.answer}</p>
          </details>)}
          <div className="support-order-links"><h3>Order-related help</h3>
            {orders.length ? <Link to="/my-orders">View your {orders.length} order{orders.length === 1 ? '' : 's'} <i className="fa-solid fa-arrow-right" /></Link>
              : <Link to="/menu">Browse the menu <i className="fa-solid fa-arrow-right" /></Link>}
            <p>Order status, cancellation eligibility, and totals come from the Foodie API.</p>
          </div>
        </section>
        <section className="checkout-panel"><span className="eyebrow">Support service</span><h2>Contact support</h2>
          <p>A support ticket or live chat service has not been configured. No message is sent or saved by this page.</p>
        </section>
      </div>
    </main>
  );
}
