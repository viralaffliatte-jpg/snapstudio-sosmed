import type { Config } from '@netlify/functions';
import { signToken } from './lib/security.mts';

export default async () => {
  const { token, expiresAt } = await signToken();
  return new Response(JSON.stringify({ token, expiresAt }), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
};

export const config: Config = {
  path: '/api/token',
  method: ['GET', 'POST'],
};
