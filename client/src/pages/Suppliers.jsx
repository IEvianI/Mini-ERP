import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Modal from '../components/Modal.jsx';

const EMPTY_FORM = { name: '', email: '', phone: '', address: '' };

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  function load() {
    api.get('/suppliers').then(setSuppliers).catch((err) => setError(err.message));
  }

  useEffect(load, []);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(supplier) {
    setEditing(supplier);
    setForm({
      name: supplier.name,
      email: supplier.email || '',
      phone: supplier.phone || '',
      address: supplier.address || '',
    });
    setFormError('');
    setModalOpen(true);
  }

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    try {
      if (editing) {
        await api.put(`/suppliers/${editing.id}`, form);
      } else {
        await api.post('/suppliers', form);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setFormError(err.message);
    }
  }

  async function handleDelete(supplier) {
    if (!window.confirm(`Supprimer le fournisseur « ${supplier.name} » ?`)) return;
    try {
      await api.delete(`/suppliers/${supplier.id}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Fournisseurs</h1>
          <div className="subtitle">{suppliers.length} fournisseur(s)</div>
        </div>
        <div className="header-actions">
          <button className="btn btn-primary" onClick={openCreate}>+ Nouveau fournisseur</button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Email</th>
                <th>Téléphone</th>
                <th>Adresse</th>
                <th className="numeric">Produits</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {suppliers.length === 0 && (
                <tr><td colSpan="6" className="empty-row">Aucun fournisseur</td></tr>
              )}
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.email || '—'}</td>
                  <td>{s.phone || '—'}</td>
                  <td>{s.address || '—'}</td>
                  <td className="numeric">
                    <span className="badge gray">{s.product_count}</span>
                  </td>
                  <td className="numeric">
                    <button className="btn btn-secondary btn-sm" onClick={() => openEdit(s)}>
                      Modifier
                    </button>{' '}
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(s)}>
                      Supprimer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <Modal
          title={editing ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}
          onClose={() => setModalOpen(false)}
        >
          {formError && <div className="alert alert-error">{formError}</div>}
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-field full">
                <label htmlFor="s-name">Nom *</label>
                <input
                  id="s-name"
                  value={form.name}
                  onChange={(e) => update('name', e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="s-email">Email</label>
                <input
                  id="s-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="s-phone">Téléphone</label>
                <input
                  id="s-phone"
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label htmlFor="s-address">Adresse</label>
                <input
                  id="s-address"
                  value={form.address}
                  onChange={(e) => update('address', e.target.value)}
                />
              </div>
            </div>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModalOpen(false)}
              >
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
