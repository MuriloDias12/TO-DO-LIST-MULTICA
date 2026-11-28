import { errorResponseSchema } from '@taskflow/shared';
import { afterAll, describe, expect, it } from 'vitest';

import { buildApp } from './app.js';

const app = buildApp();

afterAll(() => app.close());

describe('API', () => {
  it('GET /api/v1/health responde 200 com status ok', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });

  it('rota inexistente responde 404 no formato padrão de erro', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/nao-existe' });

    expect(response.statusCode).toBe(404);
    expect(errorResponseSchema.parse(response.json()).error.code).toBe('NOT_FOUND');
  });
});
