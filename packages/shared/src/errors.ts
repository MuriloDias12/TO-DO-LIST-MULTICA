import { z } from 'zod';

/** Status HTTP de cada código de erro (ADR 0001, "Erros e respostas"). */
export const errorHttpStatus = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  CONFLICT: 409,
  DEFAULT_LIST_UNDELETABLE: 409,
  RATE_LIMITED: 429,
  ACCOUNT_LOCKED: 429,
  INTERNAL_ERROR: 500,
} as const satisfies Record<string, number>;

export type ErrorCode = keyof typeof errorHttpStatus;

const errorCodes = Object.keys(errorHttpStatus) as [ErrorCode, ...ErrorCode[]];

export const errorCodeSchema = z.enum(errorCodes);

/** Formato único de erro da API: `{ error: { code, message, details } }`. */
export const errorResponseSchema = z.object({
  error: z.object({
    code: errorCodeSchema,
    message: z.string(),
    details: z.array(z.unknown()),
  }),
});

export type ErrorResponse = z.infer<typeof errorResponseSchema>;
