'use strict';

const request = require('supertest');
const app = require('../../src/app');

describe('GET /api/v1/health/live', () => {
  test('answers 200 while the server runs', async () => {
    const res = await request(app).get('/api/v1/health/live');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });
});
