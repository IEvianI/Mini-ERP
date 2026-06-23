import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Products from './pages/Products.jsx';
import ProductForm from './pages/ProductForm.jsx';
import Categories from './pages/Categories.jsx';
import Suppliers from './pages/Suppliers.jsx';
import Movements from './pages/Movements.jsx';

function Home() {
  return (
    <div className="page">
      <div className="page-header">
        <h1>Dashboard</h1>
      </div>
      <p className="muted">Page en construction…</p>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="produits" element={<Products />} />
        <Route path="produits/nouveau" element={<ProductForm />} />
        <Route path="produits/:id/modifier" element={<ProductForm />} />
        <Route path="categories" element={<Categories />} />
        <Route path="fournisseurs" element={<Suppliers />} />
        <Route path="mouvements" element={<Movements />} />
      </Route>
    </Routes>
  );
}
