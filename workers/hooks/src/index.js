const FORWARDED_HEADERS = [
  'authorization',
  'content-type',
  'x-sepay-signature',
  'x-sepay-timestamp',
];

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function buildForwardHeaders(requestHeaders) {
  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
    const value = requestHeaders.get(name);
    if (value) headers.set(name, value);
  }
  if (!headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }
  return headers;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (path === '/health' && request.method === 'GET') {
      return jsonResponse({ ok: true, service: 'tuquet-hooks' }, 200);
    }

    if (path === '/sepay-payment') {
      if (request.method !== 'POST') {
        return jsonResponse({ error: 'Method not allowed' }, 405);
      }

      const upstreamUrl = env.SEPAY_UPSTREAM_URL;
      if (!upstreamUrl) {
        return jsonResponse({ error: 'SEPAY_UPSTREAM_URL is not configured' }, 500);
      }

      try {
        const upstream = await fetch(upstreamUrl, {
          method: 'POST',
          headers: buildForwardHeaders(request.headers),
          body: request.body,
          redirect: 'manual',
        });

        console.log(
          JSON.stringify({
            event: 'sepay_webhook_forwarded',
            status: upstream.status,
          }),
        );

        const headers = new Headers();
        const contentType = upstream.headers.get('content-type');
        if (contentType) headers.set('content-type', contentType);
        return new Response(upstream.body, {
          status: upstream.status,
          headers,
        });
      } catch (error) {
        console.error(
          JSON.stringify({
            event: 'sepay_webhook_error',
            message: error instanceof Error ? error.message : 'Upstream fetch failed',
          }),
        );
        return jsonResponse({ error: 'Upstream webhook unreachable' }, 502);
      }
    }

    return jsonResponse({ error: 'Not found' }, 404);
  },
};
