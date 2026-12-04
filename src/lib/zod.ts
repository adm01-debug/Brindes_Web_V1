import { z as zodLib, config } from "zod";

/**
 * Fonte única do `z` no projeto, com o JIT do zod desligado.
 *
 * O problema: o zod sonda `Function("")` para decidir se compila validadores
 * rápidos. Sob `script-src` sem 'unsafe-eval' a sondagem falha; o zod trata a
 * exceção e usa o caminho interpretado (a validação continua correta), mas o
 * browser dispara `securitypolicyviolation`. Medido no build de produção: uma
 * violação por carregamento de página — que agora seria GRAVADA em
 * `security_events` e soterraria sinal de verdade.
 *
 * Por que não dá para configurar no entry: a sondagem acontece na CRIAÇÃO do
 * schema, não no parse, e quase todo schema nasce em escopo de módulo
 * (`validateSearch` das rotas, `leadSchema`, ...). Esses módulos são avaliados
 * antes do corpo de qualquer entry.
 *
 * Por que `z` vem de uma função e não de `export { z }`: com reexport puro o
 * Rollup trata o módulo como sem efeito e descarta a chamada — conferido, o
 * arquivo não aparecia no bundle, e a violação continuava. Fazendo o valor
 * exportado DEPENDER da chamada, ela não pode ser elidida.
 *
 * Travado por `src/lib/zod-import.test.ts`.
 */
function zodWithJitDisabled(): typeof zodLib {
  const applied = config({ jitless: true });
  if (applied.jitless !== true) {
    throw new Error("zod: não foi possível desligar o JIT (jitless)");
  }
  return zodLib;
}

export const z = zodWithJitDisabled();

/**
 * O namespace de TIPOS do zod (`zt.infer<typeof schema>`).
 *
 * `z` acima é um valor, e TypeScript não resolve membro de tipo através de
 * valor — então `z.infer` não funcionaria. Este reexport é `export type`, logo
 * não existe em runtime e não reintroduz ordem de avaliação.
 */
export type { z as zt } from "zod";
