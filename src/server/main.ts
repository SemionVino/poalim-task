import { buildApp } from './app';

const app = buildApp({ logger: true });
await app.listen({ host: '127.0.0.1', port: Number(process.env.API_PORT ?? 3001) });
