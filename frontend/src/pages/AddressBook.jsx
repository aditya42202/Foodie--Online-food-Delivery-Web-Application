import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';

const emptyAddress = { label: 'Home', recipient_name: '', phone: '', address_line: '', city: '', postal_code: '', is_default: false };

export default function AddressBook() {
  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState(emptyAddress);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const showToast = useToast();

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setAddresses(await api.addresses.list());
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const saveAddress = async (event) => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    try {
      if (editingId) await api.addresses.update(editingId, form);
      else await api.addresses.create(form);
      await reload();
      setForm(emptyAddress);
      setEditingId(null);
      showToast(editingId ? 'Address updated.' : 'Address added.');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const editAddress = (address) => {
    setForm({
      label: address.label,
      recipient_name: address.recipient_name,
      phone: address.phone,
      address_line: address.address_line,
      city: address.city,
      postal_code: address.postal_code,
      is_default: address.is_default,
    });
    setEditingId(address.id);
    document.getElementById('address-label')?.focus();
  };

  const deleteAddress = async (id) => {
    try {
      await api.addresses.remove(id);
      await reload();
      showToast('Address deleted.');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <main className="wrapper account-page">
      <div className="page-heading"><span className="eyebrow">Delivery details</span><h1>Address book</h1>
        <p>Save delivery addresses to your account for checkout.</p></div>
      <div className="address-layout">
        <section className="checkout-panel">
          <h2>{editingId ? 'Edit address' : 'Add a new address'}</h2>
          <form onSubmit={saveAddress}>
            <div className="form-field"><label htmlFor="address-label">Address label</label><input id="address-label" required maxLength="40" value={form.label} placeholder="Home, work..." onChange={(event) => setForm({ ...form, label: event.target.value })} /></div>
            <div className="form-field"><label htmlFor="address-name">Recipient name</label><input id="address-name" name="recipient_name" required minLength="2" maxLength="100" autoComplete="name" value={form.recipient_name} onChange={(event) => setForm({ ...form, recipient_name: event.target.value })} /></div>
            <div className="form-field"><label htmlFor="address-mobile">Phone number</label><input id="address-mobile" name="phone" type="tel" minLength="7" maxLength="32" required value={form.phone} placeholder="Phone number" onChange={(event) => setForm({ ...form, phone: event.target.value })} /></div>
            <div className="form-field"><label htmlFor="address-details">Street address</label><textarea id="address-details" name="address_line" required minLength="5" maxLength="300" value={form.address_line} placeholder="House/flat, street, area" onChange={(event) => setForm({ ...form, address_line: event.target.value })} /></div>
            <div className="form-field"><label htmlFor="address-city">City</label><input id="address-city" required maxLength="100" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></div>
            <div className="form-field"><label htmlFor="address-postal">Postal code</label><input id="address-postal" required minLength="3" maxLength="20" value={form.postal_code} onChange={(event) => setForm({ ...form, postal_code: event.target.value })} /></div>
            <label><input type="checkbox" checked={form.is_default} onChange={(event) => setForm({ ...form, is_default: event.target.checked })} /> Set as default address</label>
            <p className="form-error" aria-live="polite">{error}</p>
            <button className="btn" type="submit">{editingId ? 'Save address' : 'Add address'}</button>
            {editingId && <button className="text-button" type="button" onClick={() => { setEditingId(null); setForm(emptyAddress); }}>Cancel editing</button>}
          </form>
        </section>
        <section className="address-list">
          <h2>Saved addresses <span>({addresses.length})</span></h2>
          {loading ? <p role="status">Loading saved addresses…</p>
            : error && !addresses.length ? <div className="empty-state" role="alert"><p>{error}</p><button className="btn btn-small" type="button" onClick={reload}>Try again</button></div>
              : addresses.length === 0 ? <div className="empty-state"><span>📍</span><h3>No saved addresses yet</h3><p>Add an address to make checkout quicker.</p></div> :
                addresses.map((address) => (
                  <article className="checkout-panel saved-address" key={address.id}>
                    <div className="saved-address-heading"><div><h3>{address.label}</h3>{address.is_default && <span className="status-pill">Default</span>}</div></div>
                    <strong>{address.recipient_name}</strong><p>{address.phone}</p>
                    <p>{address.address_line}, {address.city} {address.postal_code}</p>
                    <div className="saved-address-actions"><button type="button" onClick={() => editAddress(address)}>Edit</button><button type="button" onClick={() => deleteAddress(address.id)}>Delete</button></div>
                  </article>
                ))}
        </section>
      </div>
    </main>
  );
}
