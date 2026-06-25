import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatPrice, formatDate } from '../api.js';

const TYPE_LABELS = {
  IN: { label: 'Entrée', badge: 'green' },
  OUT: { label: 'Sortie', badge: 'red' },
  ADJUST: { label: 'Ajustement', badge: 'blue' },
};

function buildLastSevenDays(movementsByDay) {
  const byDay = Object.fromEntries(movementsByDay.map((d) => [d.day, d]));
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const key = date.toISOString().slice(0, 10);
    days.push({
      key,
      label: date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }),
      total_in: byDay[key]?.total_in || 0,
      total_out: byDay[key]?.total_out || 0,
    });
  }
  return days;
}

function MovementsChart({ movementsByDay }) {
  const days = buildLastSevenDays(movementsByDay);
  const max = Math.max(...days.map((d) => Math.max(d.total_in, d.total_out)), 1);

  return (
    <div>
      <div className="chart">
        {days.map((d) => (
          <div key={d.key} className="chart-day">
            <div className="chart-bars">
              <div
                className="chart-bar in"
                style={{ height: `${(d.total_in / max) * 100}%` }}
                title={`Entrées : ${d.total_in}`}
              />
              <div
                className="chart-bar out"
                style={{ height: `${(d.total_out / max) * 100}%` }}
                title={`Sorties : ${d.total_out}`}
              />
            </div>
            <div className="chart-label">{d.label}</div>
          </div>
        ))}
      </div>
      <div className="chart-legend">
        <span><i className="dot in" /> Entrées</span>
        <span><i className="dot out" /> Sorties</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/stats').then(setStats).catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="page">
        <div className="page-header"><h1>Dashboard</h1></div>
        <div className="alert alert-error">{error}</div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="page">
        <div className="page-header"><h1>Dashboard</h1></div>
        <p className="muted">Chargement…</p>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <div className="subtitle">Vue d'ensemble du stock</div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Produits référencés</div>
          <div className="stat-value">{stats.product_count}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Unités en stock</div>
          <div className="stat-value">{stats.total_units.toLocaleString('fr-FR')}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Valeur du stock (prix d'achat)</div>
          <div className="stat-value">{formatPrice(stats.stock_value)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Alertes stock bas</div>
          <div className={`stat-value ${stats.low_stock_count > 0 ? 'danger' : ''}`}>
            {stats.low_stock_count}
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="card">
          <div className="card-header">Mouvements des 7 derniers jours</div>
          <div className="card-body">
            <MovementsChart movementsByDay={stats.movements_by_day} />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span>Alertes stock bas</span>
            <Link to="/produits" className="btn btn-secondary btn-sm">Voir les produits</Link>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Produit</th>
                  <th className="numeric">Stock</th>
                  <th className="numeric">Seuil</th>
                </tr>
              </thead>
              <tbody>
                {stats.low_stock.length === 0 && (
                  <tr><td colSpan="3" className="empty-row">Aucune alerte 🎉</td></tr>
                )}
                {stats.low_stock.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.name} <span className="muted">({p.sku})</span>
                    </td>
                    <td className="numeric">
                      <span className={`badge ${p.quantity <= 0 ? 'red' : 'orange'}`}>
                        {p.quantity}
                      </span>
                    </td>
                    <td className="numeric muted">{p.alert_threshold}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span>Derniers mouvements</span>
          <Link to="/mouvements" className="btn btn-secondary btn-sm">Tout voir</Link>
        </div>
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
              {stats.recent_movements.length === 0 && (
                <tr><td colSpan="5" className="empty-row">Aucun mouvement</td></tr>
              )}
              {stats.recent_movements.map((m) => {
                const type = TYPE_LABELS[m.type] || { label: m.type, badge: 'gray' };
                return (
                  <tr key={m.id}>
                    <td>{formatDate(m.created_at)}</td>
                    <td>{m.product_name} <span className="muted">({m.product_sku})</span></td>
                    <td><span className={`badge ${type.badge}`}>{type.label}</span></td>
                    <td className="numeric">
                      {m.type === 'OUT' ? '−' : m.type === 'IN' ? '+' : ''}{m.quantity}
                    </td>
                    <td>{m.reason || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
