import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ThrottlerStorage } from '@nestjs/throttler';
import { GqlThrottlerGuard } from './gql-throttler.guard';

// Subclasse apenas de teste para inspecionar métodos protegidos sem casts inseguros
class TestableGqlThrottlerGuard extends GqlThrottlerGuard {
  publicGetRequestResponse(context: ExecutionContext) {
    return this.getRequestResponse(context);
  }

  publicGetTracker(req: Record<string, unknown>) {
    return this.getTracker(req);
  }
}

describe('GqlThrottlerGuard — Rate Limiting GraphQL (Base Canônica §17)', () => {
  let guard: TestableGqlThrottlerGuard;

  beforeEach(() => {
    jest.restoreAllMocks();
    const mockStorage = {
      increment: jest.fn(),
    } as unknown as ThrottlerStorage;

    guard = new TestableGqlThrottlerGuard(
      [{ ttl: 10000, limit: 25 }],
      mockStorage,
      new Reflector(),
    );
  });

  it('deve extrair req e res do GqlExecutionContext quando a requisição for GraphQL', () => {
    const fakeReq = { ip: '192.168.0.10' };
    const fakeRes = { setHeader: jest.fn() };

    const gqlContextMock = {
      getContext: () => ({ req: fakeReq, res: fakeRes }),
    } as unknown as GqlExecutionContext;

    const createSpy = jest
      .spyOn(GqlExecutionContext, 'create')
      .mockReturnValue(gqlContextMock);

    const executionContext = {
      getType: () => 'graphql',
    } as unknown as ExecutionContext;

    const result = guard.publicGetRequestResponse(executionContext);

    expect(createSpy).toHaveBeenCalledWith(executionContext);
    expect(result.req).toBe(fakeReq);
    expect(result.res).toBe(fakeRes);
  });

  it('deve extrair req e res via switchToHttp quando a requisição for HTTP REST', () => {
    const fakeReq = { ip: '10.0.0.1' };
    const fakeRes = { setHeader: jest.fn() };

    const executionContext = {
      getType: () => 'http',
      switchToHttp: () => ({
        getRequest: () => fakeReq,
        getResponse: () => fakeRes,
      }),
    } as unknown as ExecutionContext;

    const result = guard.publicGetRequestResponse(executionContext);

    expect(result.req).toBe(fakeReq);
    expect(result.res).toBe(fakeRes);
  });

  it('deve identificar IP priorizando ips[0] (proxy), depois ip e por fim unknown', async () => {
    await expect(
      guard.publicGetTracker({ ips: ['203.0.113.5', '10.0.0.1'], ip: '1.1.1.1' }),
    ).resolves.toBe('203.0.113.5');

    await expect(
      guard.publicGetTracker({ ips: [], ip: '198.51.100.7' }),
    ).resolves.toBe('198.51.100.7');

    await expect(guard.publicGetTracker({})).resolves.toBe('unknown');
  });
});
