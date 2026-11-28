import { errorHttpStatus, type ErrorResponse } from '@taskflow/shared';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';

import { healthRoutes } from './routes/health.js';

export function buildApp(options: FastifyServerOptions = {}): FastifyInstance {
  const app = Fastify(options);

  void app.register(healthRoutes, { prefix: '/api/v1' });

  app.setNotFoundHandler((request, reply) => {
    const body: ErrorResponse = {
      error: {
        code: 'NOT_FOUND',
        message: `Rota ${request.method} ${request.url} não encontrada`,
        details: [],
      },
    };
    return reply.status(errorHttpStatus.NOT_FOUND).send(body);
  });

  return app;
}
