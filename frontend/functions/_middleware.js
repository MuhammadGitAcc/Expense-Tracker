// Cloudflare Pages Function: makes the API look like part of this website.
// Browser -> this site (/api/..., /uploads/...) -> the backend on Render.
// The login cookie stays first-party, and no CORS is needed.

const PROXIED_PREFIXES = ['/api/', '/uploads/'];

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  if (!PROXIED_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return next();
  }

  if (!env.API_ORIGIN) {
    return new Response('API_ORIGIN is not configured', { status: 500 });
  }

  const target = new URL(url.pathname + url.search, env.API_ORIGIN);
  const proxied = new Request(target, request);

  const clientIp = request.headers.get('CF-Connecting-IP');
  if (clientIp) proxied.headers.set('X-Forwarded-For', clientIp);

  return fetch(proxied, { redirect: 'manual' });
}
