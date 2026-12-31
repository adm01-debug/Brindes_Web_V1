/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unused-vars */
// `any` e `{}` são obrigatórios aqui: esta é uma declaração-merge que precisa
// casar exatamente com a assinatura genérica de FilebaseRouteOptionsInterface
// no @tanstack/router-core. Trocar por `unknown`/`object` quebra o merge.
import type { AnyContext, AnyRoute } from "@tanstack/router-core";

/**
 * O 1.168.60 removeu `server` do tipo público de FilebaseRouteOptionsInterface,
 * mas o runtime (start-server-core/createStartHandler.js:492) continua lendo
 * route.options.server.handlers. Reintroduzimos o tipo para os endpoints de API
 * e sitemaps até a migração para createServerFn.
 */
export type ServerRouteHandlerCtx<TParams = Record<string, string>> = {
  request: Request;
  params: TParams;
  pathname: string;
};

type Handler = (
  ctx: ServerRouteHandlerCtx<any>,
) => Response | undefined | Promise<Response | undefined>;

declare module "@tanstack/router-core" {
  interface FilebaseRouteOptionsInterface<
    TRegister,
    TParentRoute extends AnyRoute = AnyRoute,
    TId extends string = string,
    TPath extends string = string,
    TSearchValidator = undefined,
    TParams = {},
    TLoaderDeps extends Record<string, any> = {},
    TLoaderFn = undefined,
    TRouterContext = {},
    TRouteContextFn = AnyContext,
    TBeforeLoadFn = AnyContext,
    TRemountDepsFn = AnyContext,
    TSSR = unknown,
    TServerMiddlewares = unknown,
    THandlers = undefined,
  > {
    server?: {
      handlers?: Partial<
        Record<"ANY" | "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS" | "HEAD", Handler>
      >;
    };
  }
}
