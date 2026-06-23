import { useEffect, useState } from 'react';
import { api, formatDate } from '../api.js';
import Modal from '../components/Modal.jsx';

const TYPE_LABELS = {
  IN: { label: 'Entrée', badge: 'green' },
  OUT: { label: 'Sortie', badge: 'red' },
  ADJUST: { label: 'Ajustement', badge: 'blue' },
};

const EMPTY_FORM = { product_id: '', type: 'IN', quantity: 1, reason: '' };

export default function Movements() {
  const [movements, setMovements] = useState([]);
  const [products, setProducts] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  function load() {
    const params = new URLSearchParams();
    if (typeFilter) params.set('type', typeFilter);
    if (productFilter) params.set('product_id', productFilter);
    api
      .get(`/movements?${params}`)
      .then(setMovements)
      .catch((err) => setError(err.message));
  }

  useEffect(load, [typeFilter, productFilter]);

  useEffect(() => {
    api.get('/products').then(setProducts).catch(() => {});
  }, []);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    try {
      await api.post('/movements', {
        product_id: Number(form.product_id),
        type: form.type,
        quantity: Number(form.quantity),
        reason: form.reason,
      });
      setModalOpen(false);
      setForm(EMPTY_FORM);
      load();
      // Recharge les produits pour que les stocks affichés soient à jour
      api.get('/products').then(setProducts).catch(() => {});
    } catch (err) {
      setFormError(err.message);
    }
  }

  const selectedProduct = products.find((p) => p.id === Number(form.product_id));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Mouvements de stock</h1>
          <div className="subtitle">{movements.length} mouvement(s)</div>
        </div>
        <div className="header-actions">
          <button
            className="btn btn-primary"
            onClick={() => {
              setForm(EMPTY_FORM);
              setFormError('');
              setModalOpen(true);
            }}
          >
            + Nouveau mouvement
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="card-body inline-form">
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">Tous les types</option>
            <option value="IN">Entrées</option>
            <option value="OUT">Sorties</option>
            <option value="ADJUST">Ajustements</option>
          </select>
          <select value={productFilter} onChange={(e) => setProductFilter(e.target.value)}>
            <option value="">Tous les produits</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Produit</th>
                <th>Type</th>
                <th className="numeric">Quantité</th>
                <th>Motif</th>
              </tr>
            </thead>
            <tbody>
              {movements.length === 0 && (
                <tr><td colSpan="5" className="empty-row">Aucun mouvement</td></tr>
              )}
              {movements.map((m) => {
                const type = TYPE_LABELS[m.type] || { label: m.type, badge: 'gray' };
                return (
                  <tr key={m.id}>
                    <td>{formatDate(m.created_at)}</td>
                    <td>
                      {m.product_name} <span className="muted">({m.product_sku})</span>
                    </td>
                    <td><span className={`badge ${type.badge}`}>{type.label}</span></td>
                    <td className="numeric">
                      {m.type === 'OUT' ? '−' : m.type === 'IN' ? '+' : ''}
                      {m.quantity}
                    </td>
                    <td>{m.reason || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <Modal title="Nouveau mouvement de stock" onClose={() => setModalOpen(false)}>
          {formError && <div className="alert alert-error">{formError}</div>}
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-field full">
                <label htmlFor="m-product">Produit *</label>
                <select
                  id="m-product"
                  value={form.product_id}
                  onChange={(e) => update('product_id', e.target.value)}
                  required
                >
                  <option value="">— Choisir un produit —</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.quantity} en stock)
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="m-type">Type *</label>
                <select id="m-type" value={form.type} onChange={(e) => update('type', e.target.value)}>
                  <option value="IN">Entrée de stock</option>
                  <option value="OUT">Sortie de stock</option>
                  <option value="ADJUST">Ajustement (inventaire)</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="m-quantity">
                  {form.type === 'ADJUST' ? 'Quantité (+/-) *' : 'Quantité *'}
                </label>
                <input
                  id="m-quantity"
                  type="number"
                  min={form.type === 'ADJUST' ? undefined : 1}
                  value={form.quantity}
                  onChange={(e) => update('quantity', e.target.value)}
                  required
                />
              </div>
              <div className="form-field full">
                <label htmlFor="m-reason">Motif</label>
                <input
                  id="m-reason"
                  placeholder="Ex : Commande client #1050"
                  value={form.reason}
                  onChange={(e) => update('reason', e.target.value)}
                />
              </div>
            </div>
            {selectedProduct && form.type === 'OUT' && (
              <p className="muted" style={{ marginTop: 10, fontSize: 13 }}>
                Stock actuel : {selectedProduct.quantity} unité(s)
              </p>
            )}
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                Annuler
              </button>
              <button type="submit" className="btn btn-primary">Enregistrer</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
