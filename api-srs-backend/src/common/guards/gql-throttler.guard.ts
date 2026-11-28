import { ExecutionContext, Injectable } from '@nestjs/common';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Request, Response } from 'express';

interface GqlHttpContext {
  req: Request;
  res: Response;
}

/**
 * Adaptador de Rate Limiting para GraphQL (Base Canônica §17).
 *
 * Por que este Guard customizado é necessário?
 * O ThrottlerGuard padrão do NestJS assume requisições HTTP REST e tenta ler
 * `context.switchToHttp().getRequest()/getResponse()`, o que retorna `undefined`
 * em resolvers GraphQL e causa falha em tempo de execução ao tentar gravar headers `X-RateLimit-*`.
 */
@Injectable()
export class GqlThrottlerGuard extends ThrottlerGuard {
  protected getRequestResponse(context: ExecutionContext): {
    req: Record<string, unknown>;
    res: Record<string, unknown>;
  } {
    if (context.getType<GqlContextType>() === 'graphql') {
      const gqlCtx = GqlExecutionContext.create(context);
      const ctx = gqlCtx.getContext<GqlHttpContext>();

      return {
        req: ctx.req as unknown as Record<string, unknown>,
        res: ctx.res as unknown as Record<string, unknown>,
      };
    }

    const httpCtx = context.switchToHttp();
    return {
      req: httpCtx.getRequest<Request>() as unknown as Record<string, unknown>,
      res: httpCtx.getResponse<Response>() as unknown as Record<
        string,
        unknown
      >,
    };
  }

  /**
   * Identifica o cliente por IP de forma defensiva (suportando proxy reverso via `ips[0]`)
   * sem falhar caso o objeto de requisição não possua `ip` preenchido.
   */
  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const ips = req['ips'];
    if (
      Array.isArray(ips) &&
      typeof ips[0] === 'string' &&
      ips[0].trim() !== ''
    ) {
      return Promise.resolve(ips[0]);
    }

    const ip = req['ip'];
    if (typeof ip === 'string' && ip.trim() !== '') {
      return Promise.resolve(ip);
    }

    return Promise.resolve('unknown');
  }
}
