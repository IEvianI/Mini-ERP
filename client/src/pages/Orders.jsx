import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatPrice, formatDate } from '../api.js';
import Modal from '../components/Modal.jsx';

const STATUS_LABELS = {
  PENDING: { label: 'En attente', badge: 'orange' },
  RECEIVED: { label: 'Reçue', badge: 'green' },
  CANCELLED: { label: 'Annulée', badge: 'gray' },
};

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  function load() {
    const params = statusFilter ? `?status=${statusFilter}` : '';
    api.get(`/orders${params}`).then(setOrders).catch((err) => setError(err.message));
  }

  useEffect(load, [statusFilter]);

  async function openDetail(order) {
    try {
      setSelected(await api.get(`/orders/${order.id}`));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReceive(order) {
    if (!window.confirm(`Réceptionner la commande ${order.reference} ? Le stock sera mis à jour.`)) return;
    try {
      await api.post(`/orders/${order.id}/receive`);
      setSelected(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCancel(order) {
    if (!window.confirm(`Annuler la commande ${order.reference} ?`)) return;
    try {
      await api.post(`/orders/${order.id}/cancel`);
      setSelected(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Commandes fournisseurs</h1>
          <div className="subtitle">{orders.length} commande(s)</div>
        </div>
        <div className="header-actions">
          <Link to="/commandes/nouvelle" className="btn btn-primary">+ Nouvelle commande</Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="card-body inline-form">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Tous les statuts</option>
            <option value="PENDING">En attente</option>
            <option value="RECEIVED">Reçues</option>
            <option value="CANCELLED">Annulées</option>
          </select>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Référence</th>
                <th>Fournisseur</th>
                <th>Date</th>
                <th>Statut</th>
                <th className="numeric">Lignes</th>
                <th className="numeric">Total HT</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 && (
                <tr><td colSpan="7" className="empty-row">Aucune commande</td></tr>
              )}
              {orders.map((o) => {
                const status = STATUS_LABELS[o.status] || { label: o.status, badge: 'gray' };
                return (
                  <tr key={o.id}>
                    <td><code>{o.reference}</code></td>
                    <td>{o.supplier_name || '—'}</td>
                    <td>{formatDate(o.created_at)}</td>
                    <td><span className={`badge ${status.badge}`}>{status.label}</span></td>
                    <td className="numeric">{o.line_count}</td>
                    <td className="numeric">{formatPrice(o.total)}</td>
                    <td className="numeric">
                      <button className="btn btn-secondary btn-sm" onClick={() => openDetail(o)}>
                        Détail
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <Modal title={`Commande ${selected.reference}`} onClose={() => setSelected(null)}>
          <p style={{ marginBottom: 12 }}>
            <strong>{selected.supplier_name || 'Fournisseur inconnu'}</strong>
            <br />
            <span className="muted">
              Créée le {formatDate(selected.created_at)}
              {selected.received_at && ` · Reçue le ${formatDate(selected.received_at)}`}
            </span>
          </p>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Produit</th>
                  <th className="numeric">Qté</th>
                  <th className="numeric">PU HT</th>
                  <th className="numeric">Total</th>
                </tr>
              </thead>
              <tbody>
                {selected.lines.map((l) => (
                  <tr key={l.id}>
                    <td>{l.product_name} <span className="muted">({l.product_sku})</span></td>
                    <td className="numeric">{l.quantity}</td>
                    <td className="numeric">{formatPrice(l.unit_price)}</td>
                    <td className="numeric">{formatPrice(l.quantity * l.unit_price)}</td>
                  </tr>
                ))}
                <tr>
                  <td colSpan="3" style={{ fontWeight: 600 }}>Total HT</td>
                  <td className="numeric" style={{ fontWeight: 600 }}>{formatPrice(selected.total)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {selected.status === 'PENDING' && (
            <div className="form-actions">
              <button className="btn btn-danger" onClick={() => handleCancel(selected)}>
                Annuler la commande
              </button>
              <button className="btn btn-primary" onClick={() => handleReceive(selected)}>
                Réceptionner
              </button>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
