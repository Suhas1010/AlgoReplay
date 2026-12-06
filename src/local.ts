import { parseArgs } from 'node:util';
import app from './index.js';

const { values } = parseArgs({
  options: { host: { type: 'string' }, port: { type: 'string' }, strictPort: { type: 'boolean' } },
});
const host = values.host ?? process.env.HOST ?? '0.0.0.0';
const port = Number(values.port ?? process.env.PORT ?? 3000);
app.listen(port, host, () => {
  console.log(`DSA Step Lab listening at http://${host}:${port}`);
});
