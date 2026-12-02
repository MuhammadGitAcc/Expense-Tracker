'use strict';

const request = require('supertest');
const app = require('../../src/app');
const { clientKey } = require('../../src/middlewares/rateLimit.middleware');

const SECRET = process.env.PROXY_SECRET;
const fakeRequest = (headers, ip = '203.0.113.9') => ({
  ip,
  get: (name) => headers[name.toLowerCase()],
});

describe('clientKey', () => {
  it('uses the visitor address sent by the proxy when the secret matches', () => {
    const req = fakeRequest({ 'x-client-ip': '198.51.100.7', 'x-proxy-secret': SECRET });
    expect(clientKey(req)).toBe('198.51.100.7');
  });

  it('ignores the header when the secret is wrong or missing', () => {
    expect(clientKey(fakeRequest({ 'x-client-ip': '198.51.100.7' }))).toBe('203.0.113.9');
    expect(
      clientKey(fakeRequest({ 'x-client-ip': '198.51.100.7', 'x-proxy-secret': 'wrong' })),
    ).toBe('203.0.113.9');
  });

  it('ignores a value that is not an IP address', () => {
    const req = fakeRequest({ 'x-client-ip': 'not-an-ip', 'x-proxy-secret': SECRET });
    expect(clientKey(req)).toBe('203.0.113.9');
  });
});

describe('rate limit buckets', () => {
  const policyOf = async (headers) => {
    const res = await request(app).get('/api/v1/categories').set(headers);
    return res.headers['ratelimit-policy'];
  };

  it('gives each visitor behind the proxy their own bucket', async () => {
    const first = await policyOf({ 'X-Client-IP': '198.51.100.1', 'X-Proxy-Secret': SECRET });
    const second = await policyOf({ 'X-Client-IP': '198.51.100.2', 'X-Proxy-Secret': SECRET });
    const forged = await policyOf({ 'X-Client-IP': '198.51.100.3', 'X-Proxy-Secret': 'wrong' });
    const plain = await policyOf({});

    expect(first).toBeDefined();
    expect(first).not.toBe(second);
    expect(forged).toBe(plain);
  });
});
