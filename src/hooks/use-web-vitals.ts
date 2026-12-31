import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { onLCP, onINP, onCLS, onTTFB, onFCP, type Metric } from "web-vitals";

const ENDPOINT = "/api/public/hooks/web-vitals";
const sent = new Set<string>();

function detectUAFamily(): string {
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return "edge";
  if (/Chrome\//.test(ua)) return "chrome";
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Safari\//.test(ua)) return "safari";
  return "other";
}

function send(metric: Metric, route: string) {
  const key = `${metric.name}:${metric.id}`;
  if (sent.has(key)) return;
  sent.add(key);
  const payload = JSON.stringify({
    metric: metric.name,
    value: Math.round(metric.value * 1000) / 1000,
    rating: metric.rating,
    route: route.slice(0, 200),
    nav_type: metric.navigationType,
    ua_family: detectUAFamily(),
  });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(ENDPOINT, new Blob([payload], { type: "application/json" }));
    } else {
      void fetch(ENDPOINT, {
        method: "POST",
        body: payload,
        headers: { "Content-Type": "application/json" },
        keepalive: true,
      });
    }
  } catch {
    /* silent */
  }
}

/** `/produto/<uuid>` -> `/produto/:id`, para agrupar no dashboard. */
function toRoutePattern(pathname: string): string {
  return pathname
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "/:id")
    .replace(/\/\d+/g, "/:n");
}

export function useWebVitals() {
  const routerState = useRouterState();
  const pathname = routerState.location.pathname;

  // A rota vigente, lida no MOMENTO do envio. CLS e INP só reportam no
  // `visibilitychange`, ou seja, muito depois da navegação que os causou.
  const routeRef = useRef<string>(toRoutePattern(pathname));
  useEffect(() => {
    routeRef.current = toRoutePattern(pathname);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Inscrição ÚNICA (deps []): a web-vitals acumula um observer por
    // chamada, então reinscrever a cada navegação multiplicava observers e
    // carimbava a métrica com a rota errada.
    const cb = (m: Metric) => {
      const route = routeRef.current;
      // O filtro de painel/API mora aqui, não num early-return do efeito:
      // com inscrição única, filtrar na inscrição decidiria para sempre pela
      // primeira rota da sessão.
      if (route.startsWith("/painel") || route.startsWith("/api")) return;
      send(m, route);
    };
    onLCP(cb);
    onINP(cb);
    onCLS(cb);
    onTTFB(cb);
    onFCP(cb);
  }, []);
}
