import { config } from 'dotenv';
import { resolve } from 'path';

// Vitest doesn't get Next.js's automatic .env.local loading, so do it here.
config({ path: resolve(__dirname, '../.env.local') });
