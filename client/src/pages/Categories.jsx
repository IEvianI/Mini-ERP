import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [error, setError] = useState('');

  function load() {
    api.get('/categories').then(setCategories).catch((err) => setError(err.message));
  }

  useEffect(load, []);

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/categories', { name: newName });
      setNewName('');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRename(e) {
    e.preventDefault();
    setError('');
    try {
      await api.put(`/categories/${editingId}`, { name: editingName });
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(category) {
    const warning = category.product_count > 0
      ? `Supprimer « ${category.name} » ? ${category.product_count} produit(s) seront sans catégorie.`
      : `Supprimer la catégorie « ${category.name} » ?`;
    if (!window.confirm(warning)) return;
    try {
      await api.delete(`/categories/${category.id}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Catégories</h1>
          <div className="subtitle">{categories.length} catégorie(s)</div>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <form className="card-body inline-form" onSubmit={handleAdd}>
          <input
            className="search-input"
            placeholder="Nom de la nouvelle catégorie"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary">Ajouter</button>
        </form>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th className="numeric">Produits</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {categories.length === 0 && (
                <tr><td colSpan="3" className="empty-row">Aucune catégorie</td></tr>
              )}
              {categories.map((c) => (
                <tr key={c.id}>
                  <td>
                    {editingId === c.id ? (
                      <form className="inline-form" onSubmit={handleRename}>
                        <input
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          autoFocus
                          required
                        />
                        <button type="submit" className="btn btn-primary btn-sm">OK</button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingId(null)}
                        >
                          Annuler
                        </button>
                      </form>
                    ) : (
                      c.name
                    )}
                  </td>
                  <td className="numeric">
                    <span className="badge gray">{c.product_count}</span>
                  </td>
                  <td className="numeric">
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setEditingId(c.id);
                        setEditingName(c.name);
                      }}
                    >
                      Renommer
                    </button>{' '}
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(c)}>
                      Supprimer
                    </button>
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
