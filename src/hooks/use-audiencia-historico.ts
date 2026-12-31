import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Instante da visita mais antiga em `product_views` (RPC
 * `audiencia_historico_inicio`), que as telas de audiência põem ao lado do
 * seletor de período: sem isso, "12 meses" parece um ano inteiro mesmo
 * quando o histórico começou há semanas.
 *
 * `staleTime` de 1 hora: a data muda no máximo uma vez por noite, com o
 * primeiro registro do dia; buscar de novo a cada troca de período seria
 * consulta sem efeito.
 *
 * A RPC depende da migration `20261231210000_audiencia_historico_inicio.sql`.
 * Enquanto ela não estiver aplicada em produção, a consulta falha e o retorno
 * é `null` — a tela segue funcionando, só sem o aviso.
 */
export function useAudienciaHistorico() {
  return useQuery({
    queryKey: ["audiencia-historico-inicio"],
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("audiencia_historico_inicio");
      if (error) throw error;
      return (data ?? null) as string | null;
    },
  });
}
/** Tamanho da janela escolhida na tela, em dias. */
export type JanelaAudiencia = 30 | 90 | 365;

function emDias(desde: string, agora: Date): number | null {
  const inicio = Date.parse(desde);
  if (!Number.isFinite(inicio)) return null;
  const total = Math.floor((agora.getTime() - inicio) / 86_400_000);
  return total < 0 ? null : total;
}

/**
 * Data a exibir ao lado do seletor de período, no formato `dd/mm/aaaa`.
 *
 * Devolve `null` quando a janela pedida cabe inteira no histórico (não há o
 * que avisar) e quando algum dos dados não é data válida: nesse caso a tela
 * segue sem o aviso, em vez de inventar uma data.
 *
 * `agora` é parâmetro para o teste rodar com relógio fixo.
 */
export function inicioDoHistoricoPara(
  dias: number,
  desdeHistorico: string | null | undefined,
  agora: Date = new Date(),
): string | null {
  if (!desdeHistorico) return null;
  const existente = emDias(desdeHistorico, agora);
  if (existente === null) return null;
  if (!Number.isFinite(dias) || dias <= existente) return null;
  const [ano, mes, dia] = desdeHistorico.slice(0, 10).split("-");
  if (!ano || !mes || !dia) return null;
  return `${dia}/${mes}/${ano}`;
}

/** Texto pronto para ficar ao lado do seletor de período. */
export function avisoDeInicioDoHistorico(
  dias: number,
  desdeHistorico: string | null | undefined,
  agora: Date = new Date(),
): string | null {
  const data = inicioDoHistoricoPara(dias, desdeHistorico, agora);
  return data === null ? null : `dados a partir de ${data}`;
}
