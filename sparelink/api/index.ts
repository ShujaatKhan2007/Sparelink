// Vercel serverless entry: all /api/* requests are rewritten here (see vercel.json).
import 'dotenv/config';
import app from '../server/app.ts';

export default app;
