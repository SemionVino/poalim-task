// `npm run dev` starts everything at once and Vite is ready before the API. A page that is already open then asks
// for data through the proxy too early and shows "server unavailable". So the web server waits for the API first.
import { connect } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';

const port = Number(process.env.API_PORT ?? 3001); // the same default as the proxy in vite.config.ts
const giveUpAt = Date.now() + 30_000;

const isListening = () =>
  new Promise<boolean>((resolve) => {
    const socket = connect(port, '127.0.0.1')
      .once('connect', () => {
        socket.end();
        resolve(true);
      })
      .once('error', () => resolve(false));
  });

while (!(await isListening())) {
  if (Date.now() > giveUpAt) {
    console.warn(`The API is still not listening on port ${port}. Starting the web server anyway.`);
    break;
  }
  await sleep(200);
}
