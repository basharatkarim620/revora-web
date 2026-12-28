const SUPABASE_ORIGIN = 'https://soqgylafkwrrvlvuwbhw.supabase.co';
const ALLOWED_PREFIXES = [
  '/rest/v1/',
  '/auth/v1/',
  '/storage/v1/',
  '/functions/v1/',
  '/realtime/v1/',
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/supabase/')) {
      const upstreamPath = url.pathname.slice('/supabase'.length);
      if (!ALLOWED_PREFIXES.some((prefix) => upstreamPath.startsWith(prefix))) {
        return new Response(JSON.stringify({ error: 'Not found' }), {
          status: 404,
          headers: { 'content-type': 'application/json' },
        });
      }

      const upstreamUrl = new URL(upstreamPath + url.search, SUPABASE_ORIGIN);
      const headers = new Headers(request.headers);
      headers.delete('host');
      headers.delete('cf-connecting-ip');
      headers.delete('cf-ipcountry');
      headers.delete('cf-ray');
      headers.delete('cf-visitor');
      headers.delete('x-forwarded-host');

      // Forward WebSocket upgrades directly for Supabase Realtime chat.
      if ((headers.get('upgrade') || '').toLowerCase() === 'websocket') {
        return fetch(new Request(upstreamUrl.toString(), {
          method: request.method,
          headers,
        }));
      }

      const isBodyAllowed = request.method !== 'GET' && request.method !== 'HEAD';
      const upstreamResp = await fetch(upstreamUrl.toString(), {
        method: request.method,
        headers,
        body: isBodyAllowed ? request.body : undefined,
        redirect: 'manual',
      });

      const respHeaders = new Headers(upstreamResp.headers);
      respHeaders.set('X-Content-Type-Options', 'nosniff');
      if (upstreamPath.startsWith('/auth/v1/') || upstreamPath.startsWith('/rest/v1/')) {
        respHeaders.set('Cache-Control', 'no-store');
      }

      return new Response(upstreamResp.body, {
        status: upstreamResp.status,
        statusText: upstreamResp.statusText,
        headers: respHeaders,
      });
    }

    return env.ASSETS.fetch(request);
  },
};
