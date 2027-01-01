import { getStore } from '@netlify/blobs';

const KEY = 'latest';

export const readDigest = options =>
  getStore('digest').get(KEY, { type: 'json', ...options });

export const writeDigest = digest =>
  getStore('digest').setJSON(KEY, digest);
