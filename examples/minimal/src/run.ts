import { createMinimalApp } from './index.js';

const app = createMinimalApp();
const write = await app.endpoint.dispatch(app.request('records.write', { id: 'one', value: 'Adamantum' }));
const read = await app.endpoint.dispatch(app.request('records.read', { id: 'one' }));
console.log(JSON.stringify({ write: write.payload.data, read: read.payload.data }, null, 2));
