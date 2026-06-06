import db from './db.js';

// Vide les tables avant de re-seeder
db.exec(`
  DELETE FROM movements;
  DELETE FROM products;
  DELETE FROM suppliers;
  DELETE FROM categories;
  DELETE FROM sqlite_sequence WHERE name IN ('movements', 'products', 'suppliers', 'categories');
`);

const insertCategory = db.prepare('INSERT INTO categories (name) VALUES (?)');
const categories = ['Périphériques', 'Composants', 'Stockage', 'Réseau', 'Câbles & connectique'];
for (const name of categories) insertCategory.run(name);

const insertSupplier = db.prepare(
  'INSERT INTO suppliers (name, email, phone, address) VALUES (?, ?, ?, ?)'
);
const suppliers = [
  ['TechDistrib', 'contact@techdistrib.fr', '01 42 55 63 21', '14 rue des Entrepreneurs, 75015 Paris'],
  ['Grossitek', 'commandes@grossitek.com', '04 78 12 90 45', '3 avenue Berthelot, 69007 Lyon'],
  ['InfoSupply', 'ventes@infosupply.fr', '02 40 71 33 08', '27 quai de la Fosse, 44000 Nantes'],
  ['Composants Express', 'pro@composants-express.fr', '05 61 24 87 56', '9 rue du Languedoc, 31000 Toulouse'],
];
for (const s of suppliers) insertSupplier.run(...s);

const insertProduct = db.prepare(`
  INSERT INTO products (sku, name, description, category_id, supplier_id, purchase_price, sale_price, quantity, alert_threshold)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const products = [
  ['PER-0001', 'Clavier mécanique AZERTY', 'Switches rouges, rétroéclairage RGB', 1, 1, 45.9, 89.99, 24, 8],
  ['PER-0002', 'Souris sans fil ergonomique', 'Capteur 16000 DPI, autonomie 70h', 1, 1, 22.5, 49.99, 37, 10],
  ['PER-0003', 'Webcam Full HD 1080p', 'Micro intégré, champ de vision 78°', 1, 2, 28.0, 59.9, 6, 8],
  ['PER-0004', 'Casque audio USB', 'Micro antibruit, coussinets mémoire de forme', 1, 3, 31.2, 69.99, 15, 5],
  ['COM-0001', 'SSD NVMe 1 To', 'Lecture 7000 Mo/s, PCIe 4.0', 3, 2, 61.0, 109.99, 42, 12],
  ['COM-0002', 'Barrette RAM 16 Go DDR5', '5600 MHz, CL36', 2, 4, 48.5, 84.9, 30, 10],
  ['COM-0003', 'Alimentation 750W Gold', 'Modulaire, certifiée 80+ Gold', 2, 4, 72.0, 129.9, 11, 6],
  ['COM-0004', 'Carte mère ATX B850', 'Socket AM5, WiFi 6E intégré', 2, 4, 118.0, 199.99, 8, 4],
  ['STO-0001', 'Disque dur externe 2 To', 'USB-C, compatible PS5/Xbox', 3, 2, 54.3, 94.99, 19, 8],
  ['STO-0002', 'Clé USB 128 Go', 'USB 3.2, lecture 400 Mo/s', 3, 3, 8.9, 19.99, 68, 20],
  ['RES-0001', 'Switch 8 ports Gigabit', 'Boîtier métal, fanless', 4, 3, 19.8, 39.9, 14, 6],
  ['RES-0002', 'Routeur WiFi 6 AX3000', 'Double bande, 4 ports LAN', 4, 1, 62.4, 119.99, 9, 5],
  ['RES-0003', 'Carte réseau PCIe 2.5G', 'Chipset Realtek, low profile inclus', 4, 4, 14.6, 29.99, 3, 5],
  ['CAB-0001', 'Câble HDMI 2.1 2m', '8K@60Hz, tressé nylon', 5, 3, 6.2, 14.99, 55, 15],
  ['CAB-0002', 'Câble USB-C vers USB-C 1m', '100W Power Delivery', 5, 3, 3.8, 9.99, 4, 15],
  ['CAB-0003', 'Multiprise parafoudre 8 prises', 'Interrupteur, 2 ports USB', 5, 1, 12.5, 24.99, 21, 8],
];
for (const p of products) insertProduct.run(...p);

// Quelques mouvements récents pour alimenter l'historique et le dashboard
const insertMovement = db.prepare(`
  INSERT INTO movements (product_id, type, quantity, reason, created_at)
  VALUES (?, ?, ?, ?, datetime('now', ?))
`);
const movements = [
  [1, 'IN', 10, 'Réapprovisionnement fournisseur', '-9 days'],
  [5, 'IN', 20, 'Réapprovisionnement fournisseur', '-9 days'],
  [2, 'OUT', 5, 'Commande client #1042', '-8 days'],
  [10, 'OUT', 12, 'Commande client #1043', '-7 days'],
  [14, 'OUT', 8, 'Commande client #1043', '-7 days'],
  [3, 'OUT', 4, 'Commande client #1044', '-6 days'],
  [7, 'IN', 6, 'Réapprovisionnement fournisseur', '-5 days'],
  [15, 'OUT', 10, 'Commande client #1045', '-4 days'],
  [13, 'OUT', 2, 'Commande client #1046', '-4 days'],
  [6, 'IN', 15, 'Réapprovisionnement fournisseur', '-3 days'],
  [9, 'OUT', 3, 'Commande client #1047', '-2 days'],
  [12, 'OUT', 2, 'Vente comptoir', '-1 days'],
  [1, 'OUT', 4, 'Commande client #1048', '-1 days'],
  [11, 'ADJUST', -1, 'Casse constatée en inventaire', '0 days'],
];
for (const m of movements) insertMovement.run(...m);

console.log('Base de données initialisée avec les données de démonstration.');
