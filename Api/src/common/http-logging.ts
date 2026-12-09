import { Logger } from '@nestjs/common';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

interface HttpLogEntry {
  event: 'http_request_completed';
  requestId: string;
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
  responseSizeBytes?: number;
}

const logger = new Logger('HTTP');

export function createHttpLoggingAdapter(): FastifyAdapter {
  const adapter = new FastifyAdapter({ trustProxy: true });
  registerHttpLogging(adapter.getInstance());
  return adapter;
}

export function registerHttpLogging(server: FastifyInstance): void {
  const startedAt = new WeakMap<FastifyRequest, number>();

  server.addHook('onRequest', (request, response, done) => {
    startedAt.set(request, performance.now());
    response.header('x-request-id', request.id);
    done();
  });

  server.addHook('onResponse', (request, response, done) => {
    const entry = createLogEntry(
      request,
      response,
      startedAt.get(request) ?? performance.now(),
    );
    const message = JSON.stringify(entry);

    if (entry.statusCode >= 500) {
      logger.error(message);
    } else if (entry.statusCode >= 400) {
      logger.warn(message);
    } else {
      logger.log(message);
    }

    done();
  });
}

function createLogEntry(
  request: FastifyRequest,
  response: FastifyReply,
  startedAt: number,
): HttpLogEntry {
  const contentLength = response.getHeader('content-length');
  const responseSizeBytes =
    typeof contentLength === 'number' || typeof contentLength === 'string'
      ? Number(contentLength)
      : undefined;

  return {
    event: 'http_request_completed',
    requestId: request.id,
    method: request.method,
    route:
      request.routeOptions.url ?? request.url.split('?', 1)[0] ?? 'unknown',
    statusCode: response.statusCode,
    durationMs: Number((performance.now() - startedAt).toFixed(2)),
    ...(Number.isFinite(responseSizeBytes) ? { responseSizeBytes } : {}),
  };
}
