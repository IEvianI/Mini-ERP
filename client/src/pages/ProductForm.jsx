import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';

const EMPTY_FORM = {
  sku: '',
  name: '',
  description: '',
  category_id: '',
  supplier_id: '',
  purchase_price: '',
  sale_price: '',
  quantity: 0,
  alert_threshold: 5,
};

export default function ProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY_FORM);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/categories').then(setCategories).catch(() => {});
    api.get('/suppliers').then(setSuppliers).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    api
      .get(`/products/${id}`)
      .then((p) =>
        setForm({
          sku: p.sku,
          name: p.name,
          description: p.description || '',
          category_id: p.category_id || '',
          supplier_id: p.supplier_id || '',
          purchase_price: p.purchase_price,
          sale_price: p.sale_price,
          quantity: p.quantity,
          alert_threshold: p.alert_threshold,
        })
      )
      .catch((err) => setError(err.message));
  }, [id, isEdit]);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);

    const payload = {
      ...form,
      category_id: form.category_id ? Number(form.category_id) : null,
      supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
      purchase_price: Number(form.purchase_price) || 0,
      sale_price: Number(form.sale_price) || 0,
      quantity: Number(form.quantity) || 0,
      alert_threshold: Number(form.alert_threshold) || 0,
    };

    try {
      if (isEdit) {
        await api.put(`/products/${id}`, payload);
      } else {
        await api.post('/products', payload);
      }
      navigate('/produits');
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{isEdit ? 'Modifier le produit' : 'Nouveau produit'}</h1>
          {isEdit && <div className="subtitle">{form.sku}</div>}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <form className="card-body" onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="sku">Référence (SKU) *</label>
              <input
                id="sku"
                value={form.sku}
                onChange={(e) => update('sku', e.target.value)}
                placeholder="Ex : PER-0005"
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="name">Nom *</label>
              <input
                id="name"
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                placeholder="Nom du produit"
                required
              />
            </div>
            <div className="form-field full">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                rows="2"
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="category">Catégorie</label>
              <select
                id="category"
                value={form.category_id}
                onChange={(e) => update('category_id', e.target.value)}
              >
                <option value="">— Aucune —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="supplier">Fournisseur</label>
              <select
                id="supplier"
                value={form.supplier_id}
                onChange={(e) => update('supplier_id', e.target.value)}
              >
                <option value="">— Aucun —</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="purchase_price">Prix d'achat (€ HT)</label>
              <input
                id="purchase_price"
                type="number"
                step="0.01"
                min="0"
                value={form.purchase_price}
                onChange={(e) => update('purchase_price', e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="sale_price">Prix de vente (€ TTC)</label>
              <input
                id="sale_price"
                type="number"
                step="0.01"
                min="0"
                value={form.sale_price}
                onChange={(e) => update('sale_price', e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="quantity">Quantité en stock</label>
              <input
                id="quantity"
                type="number"
                min="0"
                value={form.quantity}
                onChange={(e) => update('quantity', e.target.value)}
                disabled={isEdit}
                title={isEdit ? 'Le stock se modifie via les mouvements' : undefined}
              />
            </div>
            <div className="form-field">
              <label htmlFor="alert_threshold">Seuil d'alerte</label>
              <input
                id="alert_threshold"
                type="number"
                min="0"
                value={form.alert_threshold}
                onChange={(e) => update('alert_threshold', e.target.value)}
              />
            </div>
          </div>

          <div className="form-actions">
            <Link to="/produits" className="btn btn-secondary">Annuler</Link>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
