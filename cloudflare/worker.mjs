import { createApi } from '../app/service.mjs';
import { NAMES } from '../app/config.mjs';
import { D1Store } from './store.mjs';

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/api/')) {
      // Limitar también la lectura del cuerpo antes de adaptar al contrato compartido con AWS.
      let body = '';
      if (request.body) {
        const reader = request.body.getReader();
        const chunks = []; let size = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > 4096) {
            await reader.cancel();
            return Response.json({ error: 'Las pistas son demasiado largas.' }, { status: 413, headers: { 'cache-control': 'no-store' } });
          }
          chunks.push(value);
        }
        const joined = new Uint8Array(size); let offset = 0;
        for (const chunk of chunks) { joined.set(chunk, offset); offset += chunk.byteLength; }
        body = new TextDecoder().decode(joined);
      }
      const api = createApi({ store: new D1Store(env.DB, env.GAME_ID, NAMES), roomCode: env.ROOM_CODE });
      const result = await api({ rawPath: path, requestContext: { http: { method: request.method } }, headers: Object.fromEntries(request.headers), body });
      return new Response(result.body, { status: result.statusCode, headers: result.headers });
    }
    if (!['/', '/app.js'].includes(path) || !['GET', 'HEAD'].includes(request.method)) {
      return new Response('Página no encontrada', { status: 404 });
    }
    const asset = await env.ASSETS.fetch(request);
    const response = new Response(asset.body, asset);
    response.headers.set('cache-control', 'no-store');
    response.headers.set('x-content-type-options', 'nosniff');
    response.headers.set('referrer-policy', 'no-referrer');
    response.headers.set('content-security-policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    return response;
  },
};
