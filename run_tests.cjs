import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node/path';
import { createHash } from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Run the tests
import('../src/i18n/locales/fr.ts').then(() => {
  console.log('fr.ts OK');
}).catch(e => {
  console.error('fr.ts error:', e);
});

import('../src/i18n/locales/en.ts').then(() => {
  console.log('en.ts OK');
}).catch(e => {
  console.error('en.ts error:', e);
});

import('../src/i18n/locales/ar.ts').then(() => {
  console.log('ar.ts OK');
}).catch(e => {
  console.error('ar.ts error:', e);
});