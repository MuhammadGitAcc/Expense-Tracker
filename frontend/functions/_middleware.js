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

  // Tell the backend who the visitor is. The secret proves that the header comes from this
  // file, so nobody can pick their own rate-limit address by calling the API directly.
  proxied.headers.delete('X-Client-IP');
  proxied.headers.delete('X-Proxy-Secret');
  const clientIp = request.headers.get('CF-Connecting-IP');
  if (clientIp) {
    proxied.headers.set('X-Forwarded-For', clientIp);
    if (env.PROXY_SECRET) {
      proxied.headers.set('X-Client-IP', clientIp);
      proxied.headers.set('X-Proxy-Secret', env.PROXY_SECRET);
    }
  }

  return fetch(proxied, { redirect: 'manual' });
}
