import express from 'express';
import cors from 'cors';
import productsRouter from './routes/products.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/products', productsRouter);

export default app;
