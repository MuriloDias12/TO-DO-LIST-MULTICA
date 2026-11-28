import { describe, expect, it } from 'vitest';

import { errorHttpStatus, errorResponseSchema } from './errors.js';

describe('errorResponseSchema', () => {
  it('aceita o formato padrão de erro', () => {
    const body = { error: { code: 'NOT_FOUND', message: 'Tarefa não encontrada', details: [] } };

    expect(errorResponseSchema.parse(body)).toEqual(body);
  });

  it('rejeita código não registrado e campos ausentes', () => {
    expect(
      errorResponseSchema.safeParse({ error: { code: 'TEAPOT', message: 'x', details: [] } })
        .success,
    ).toBe(false);
    expect(errorResponseSchema.safeParse({ error: { code: 'NOT_FOUND' } }).success).toBe(false);
  });

  it('mapeia cada código para o status HTTP do ADR 0001', () => {
    expect(errorHttpStatus.VALIDATION_ERROR).toBe(400);
    expect(errorHttpStatus.ACCOUNT_LOCKED).toBe(429);
    expect(errorHttpStatus.INTERNAL_ERROR).toBe(500);
  });
});
