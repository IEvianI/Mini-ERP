import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatPrice } from '../api.js';

function StockBadge({ product }) {
  if (product.quantity <= 0) return <span className="badge red">Rupture</span>;
  if (product.quantity <= product.alert_threshold) {
    return <span className="badge orange">Stock bas · {product.quantity}</span>;
  }
  return <span className="badge green">{product.quantity} en stock</span>;
}

export default function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/categories').then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (categoryId) params.set('category_id', categoryId);
    if (lowStockOnly) params.set('low_stock', 'true');

    setLoading(true);
    const timer = setTimeout(() => {
      api
        .get(`/products?${params}`)
        .then(setProducts)
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [search, categoryId, lowStockOnly]);

  async function handleDelete(product) {
    if (!window.confirm(`Supprimer le produit « ${product.name} » ?`)) return;
    try {
      await api.delete(`/products/${product.id}`);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Produits</h1>
          <div className="subtitle">{products.length} produit(s)</div>
        </div>
        <div className="header-actions">
          <a href="/api/products/export/csv" className="btn btn-secondary" download>
            Exporter en CSV
          </a>
          <Link to="/produits/nouveau" className="btn btn-primary">+ Nouveau produit</Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="card-body inline-form">
          <input
            className="search-input"
            type="search"
            placeholder="Rechercher par nom ou référence…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Toutes les catégories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
            />
            Stock bas uniquement
          </label>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Référence</th>
                <th>Produit</th>
                <th>Catégorie</th>
                <th>Fournisseur</th>
                <th className="numeric">Prix de vente</th>
                <th>Stock</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan="7" className="empty-row">Chargement…</td></tr>
              )}
              {!loading && products.length === 0 && (
                <tr><td colSpan="7" className="empty-row">Aucun produit trouvé</td></tr>
              )}
              {!loading && products.map((p) => (
                <tr key={p.id}>
                  <td><code>{p.sku}</code></td>
                  <td>{p.name}</td>
                  <td>{p.category_name || '—'}</td>
                  <td>{p.supplier_name || '—'}</td>
                  <td className="numeric">{formatPrice(p.sale_price)}</td>
                  <td><StockBadge product={p} /></td>
                  <td className="numeric">
                    <Link to={`/produits/${p.id}/modifier`} className="btn btn-secondary btn-sm">Modifier</Link>{' '}
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p)}>Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
