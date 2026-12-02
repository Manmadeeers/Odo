import { Logger } from '@nestjs/common';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { registerHttpLogging } from './http-logging.js';

type Hook = (...arguments_: any[]) => void;

function createHooks() {
  const hooks = new Map<string, Hook>();
  const server = {
    addHook: vi.fn((name: string, hook: Hook) => {
      hooks.set(name, hook);
    }),
  } as unknown as FastifyInstance;

  registerHttpLogging(server);
  return hooks;
}

function createRequest(overrides: Partial<FastifyRequest> = {}) {
  return {
    id: 'req-42',
    method: 'POST',
    url: '/routes/saved/123?secret=hidden',
    routeOptions: { url: '/routes/saved/:id' },
    ...overrides,
  } as FastifyRequest;
}

function createResponse(statusCode: number) {
  const header = vi.fn();
  const response = {
    statusCode,
    header,
    getHeader: vi.fn((name: string) =>
      name.toLowerCase() === 'content-length' ? '128' : undefined,
    ),
  } as unknown as FastifyReply;

  return { header, response };
}

describe('HTTP logging hooks', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs a structured request summary without query strings', () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    const hooks = createHooks();
    const request = createRequest();
    const { header, response } = createResponse(201);
    const done = vi.fn();

    hooks.get('onRequest')?.(request, response, done);
    hooks.get('onResponse')?.(request, response, done);

    expect(header).toHaveBeenCalledWith('x-request-id', 'req-42');
    expect(done).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toMatchObject({
      event: 'http_request_completed',
      requestId: 'req-42',
      method: 'POST',
      route: '/routes/saved/:id',
      statusCode: 201,
      responseSizeBytes: 128,
    });
    expect(log.mock.calls[0]?.[0]).not.toContain('secret');
  });

  it('uses warning and error levels for unsuccessful responses', () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const error = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});
    const hooks = createHooks();
    const clientRequest = createRequest();
    const serverRequest = createRequest({ id: 'req-43' });
    const clientResponse = createResponse(400).response;
    const serverResponse = createResponse(500).response;

    hooks.get('onRequest')?.(clientRequest, clientResponse, vi.fn());
    hooks.get('onRequest')?.(serverRequest, serverResponse, vi.fn());
    hooks.get('onResponse')?.(clientRequest, clientResponse, vi.fn());
    hooks.get('onResponse')?.(serverRequest, serverResponse, vi.fn());

    expect(warn).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledOnce();
  });
});
