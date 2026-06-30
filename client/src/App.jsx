import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import ProductForm from './pages/ProductForm.jsx';
import Categories from './pages/Categories.jsx';
import Suppliers from './pages/Suppliers.jsx';
import Movements from './pages/Movements.jsx';
import Orders from './pages/Orders.jsx';
import OrderForm from './pages/OrderForm.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="produits" element={<Products />} />
        <Route path="produits/nouveau" element={<ProductForm />} />
        <Route path="produits/:id/modifier" element={<ProductForm />} />
        <Route path="categories" element={<Categories />} />
        <Route path="fournisseurs" element={<Suppliers />} />
        <Route path="mouvements" element={<Movements />} />
        <Route path="commandes" element={<Orders />} />
        <Route path="commandes/nouvelle" element={<OrderForm />} />
      </Route>
    </Routes>
  );
}
