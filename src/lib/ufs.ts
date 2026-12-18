import { z } from "@/lib/zod";

/**
 * Unidades federativas, para os filtros por estado.
 *
 * Vivia dentro de `buscar.tsx`. A listagem de empresas precisa da mesma lista:
 * a RPC `search_companies` aceita `_state` desde sempre e nenhuma tela passava
 * o parâmetro, então filtrar empresa por estado existia no banco e não existia
 * na interface. Duas cópias da lista divergiriam no primeiro ajuste.
 */
export const UFS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

export type UF = (typeof UFS)[number];

/** Aceita só UF válida; qualquer outra coisa vira "" (sem filtro). */
export const ufSchema = z
  .string()
  .transform((v) => v.trim().toUpperCase())
  .refine((v) => v === "" || (UFS as readonly string[]).includes(v), "UF inválida");
