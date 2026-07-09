// Point d'entrée Vercel : l'app Express est exposée comme fonction serverless.
// Toutes les routes /api/* y sont réécrites (voir vercel.json).
import app from '../server/src/app.js';

export default app;
