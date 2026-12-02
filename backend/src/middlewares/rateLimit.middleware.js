'use strict';

const crypto = require('crypto');
const net = require('net');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const handler = (_req, _res, next) => next(ApiError.tooManyRequests());

function sameSecret(a, b) {
  const left = Buffer.from(String(a ?? ''));
  const right = Buffer.from(String(b ?? ''));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

/**
 * Who is calling? Normally the address Express sees (req.ip).
 * Behind the Cloudflare proxy file that address belongs to Cloudflare, not to the visitor, so
 * the proxy sends the visitor in X-Client-IP together with a secret (X-Proxy-Secret). The header
 * is trusted only when the secret matches: anyone calling the API directly cannot pick their own
 * rate-limit key.
 */
function clientKey(req) {
  const claimed = req.get('x-client-ip');
  if (
    env.proxySecret &&
    claimed &&
    net.isIP(claimed) &&
    sameSecret(req.get('x-proxy-secret'), env.proxySecret)
  ) {
    return ipKeyGenerator(claimed);
  }
  return ipKeyGenerator(req.ip);
}

/** Applied to the whole API. */
const apiLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.max,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: clientKey,
  handler,
  // Uptime monitors must never be blocked.
  skip: (req) => req.path.endsWith('/health') || req.path.endsWith('/health/live'),
});

/** Stricter limit for login/register/password endpoints (used from Phase 3). */
const authLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.authMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: clientKey,
  handler,
});

/** Exports are heavy: a tenth of the normal API limit (30 per 15 minutes by default). */
const exportLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  limit: Math.max(1, Math.floor(env.rateLimit.max / 10)),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: clientKey,
  handler,
});

module.exports = { apiLimiter, authLimiter, exportLimiter, clientKey };
