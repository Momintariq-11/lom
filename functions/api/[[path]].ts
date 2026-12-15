import api, { type Env } from '../../server/apiRoutes';

// Cloudflare sends every /api/... address to this file; its name and place are fixed by Cloudflare

export const onRequest = ({ request, env }: { request: Request; env: Env }) => api.fetch(request, env);
