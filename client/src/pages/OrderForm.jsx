import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, formatPrice } from '../api.js';

export default function OrderForm() {
  const navigate = useNavigate();
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [supplierId, setSupplierId] = useState('');
  const [lines, setLines] = useState([{ product_id: '', quantity: 1, unit_price: '' }]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/suppliers').then(setSuppliers).catch(() => {});
    api.get('/products').then(setProducts).catch(() => {});
  }, []);

  function updateLine(index, field, value) {
    setLines((prev) => {
      const next = prev.map((l, i) => (i === index ? { ...l, [field]: value } : l));
      // Pré-remplit le prix unitaire avec le prix d'achat du produit
      if (field === 'product_id') {
        const product = products.find((p) => p.id === Number(value));
        if (product) next[index].unit_price = product.purchase_price;
      }
      return next;
    });
  }

  function addLine() {
    setLines((prev) => [...prev, { product_id: '', quantity: 1, unit_price: '' }]);
  }

  function removeLine(index) {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  const total = useMemo(
    () =>
      lines.reduce(
        (sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unit_price) || 0),
        0
      ),
    [lines]
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/orders', {
        supplier_id: Number(supplierId),
        lines: lines.map((l) => ({
          product_id: Number(l.product_id),
          quantity: Number(l.quantity),
          unit_price: Number(l.unit_price) || 0,
        })),
      });
      navigate('/commandes');
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Nouvelle commande fournisseur</h1>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <form className="card-body" onSubmit={handleSubmit}>
          <div className="form-field" style={{ maxWidth: 320 }}>
            <label htmlFor="o-supplier">Fournisseur *</label>
            <select
              id="o-supplier"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              required
            >
              <option value="">— Choisir un fournisseur —</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="table-wrapper" style={{ marginTop: 20 }}>
            <table>
              <thead>
                <tr>
                  <th>Produit</th>
                  <th className="numeric" style={{ width: 110 }}>Quantité</th>
                  <th className="numeric" style={{ width: 140 }}>PU HT (€)</th>
                  <th className="numeric" style={{ width: 120 }}>Total</th>
                  <th style={{ width: 60 }}></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={index}>
                    <td>
                      <select
                        value={line.product_id}
                        onChange={(e) => updateLine(index, 'product_id', e.target.value)}
                        required
                        style={{ width: '100%' }}
                      >
                        <option value="">— Choisir un produit —</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.sku})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        min="1"
                        value={line.quantity}
                        onChange={(e) => updateLine(index, 'quantity', e.target.value)}
                        required
                        style={{ width: '100%', textAlign: 'right' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={line.unit_price}
                        onChange={(e) => updateLine(index, 'unit_price', e.target.value)}
                        style={{ width: '100%', textAlign: 'right' }}
                      />
                    </td>
                    <td className="numeric">
                      {formatPrice((Number(line.quantity) || 0) * (Number(line.unit_price) || 0))}
                    </td>
                    <td className="numeric">
                      {lines.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => removeLine(index)}
                        >
                          ×
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td colSpan="3" style={{ fontWeight: 600 }}>Total HT</td>
                  <td className="numeric" style={{ fontWeight: 600 }}>{formatPrice(total)}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addLine}>
              + Ajouter une ligne
            </button>
          </div>

          <div className="form-actions">
            <Link to="/commandes" className="btn btn-secondary">Annuler</Link>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Création…' : 'Créer la commande'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
