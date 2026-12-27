#!/usr/bin/env node
// Conferência das refs de resgate (refs/autosave*, refs/prhead/*).
//
// Por que existe: um agente já gastou horas refazendo esta análise, porque as
// refs de resgate moram no clone de cada máquina — o `vigia-branches.mjs` só
// olha `refs/remotes/origin` e nunca as vê. Este script roda onde elas estão e
// responde a única pergunta que importa:
//
//   "algum arquivo que existe nas refs de resgate NÃO existe hoje na main?"
//
// Critério (todos por CONTEÚDO, nunca por nome de branch):
//
//   1. caminho: a main tem o arquivo?                -> `main:<caminho>` existe
//   2. idêntico: a main tem o mesmo blob?            -> blob está na main
//   3. renomeado: o conteúdo foi para outro caminho? -> blob de outro caminho
//   4. editado: mesmo arquivo, pequena edição?       -> similaridade >= 50%
//   5. na fila: a branch remota ainda existe e tem?  -> PR aberta, não perdido
//   6. sucessor: a main cita o caminho antigo?       -> absorção declarada
//
// Os testes 3 e 4 existem porque o alarme já gritou 4 vezes à toa: o conteúdo
// estava vivo na main sob outro nome (`supabase-env.ts` ->
// `env.server.ts`) ou com 3 linhas de cabeçalho a mais. Alarme que sempre toca
// ninguém escuta — então nome diferente só conta como perda se o conteúdo
// também não estiver em lugar nenhum.
//
// O teste 5 separa "trabalho vivo numa PR aberta" de "trabalho órfão". Só o
// segundo merece alarme: refs de autosave são cópia de branch em andamento.
//
// NÃO apaga ref nenhuma. Só lê.
//
// Uso: node scripts/vigia-refs.mjs
//      DETALHADO=1 node scripts/vigia-refs.mjs   -> lista cada arquivo conferido

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const REFS = ["refs/autosave", "refs/autosave-conferido", "refs/autosave-bloqueado", "refs/prhead"];
const DETALHADO = process.env.DETALHADO === "1";
const SIMILARIDADE_MINIMA = 0.5;

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();
}

function gitOk(...args) {
  try {
    execFileSync("git", args, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function refs() {
  const fora = [];
  for (const raiz of REFS) {
    const saida = git("for-each-ref", "--format=%(refname)", raiz);
    if (saida) fora.push(...saida.split("\n").filter(Boolean));
  }
  return fora;
}

// Blob de cada caminho na main, para o teste de conteúdo.
function blobsDaMain() {
  const mapa = new Map();
  for (const linha of git("ls-tree", "-r", "origin/main").split("\n")) {
    const [meta, caminho] = linha.split("\t");
    const blob = meta.split(" ")[2];
    if (caminho) mapa.set(caminho, blob);
  }
  return mapa;
}

// Linhas não vazias, normalizadas — usadas no teste de similaridade.
function linhas(blob) {
  const texto = execFileSync("git", ["cat-file", "blob", blob], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return new Set(
    texto
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean),
  );
}

// Teste 7: remocao declarada. Arquivo apagado de proposito (cache de ferramenta,
// artefato gerado) continua nas refs de resgate e parecia orfao para sempre. O
// registro fica em scripts/remocoes-declaradas.json, versionado, com o motivo —
// apagar sem motivo escrito nao passa em revisao.
const REMOCOES = (() => {
  const caminho = new URL("./remocoes-declaradas.json", import.meta.url);
  if (!existsSync(caminho)) return new Set();
  const dados = JSON.parse(readFileSync(caminho, "utf8"));
  return new Set((dados.removidos || []).map((r) => r.caminho));
})();

// Cache: ler 2 mil blobs a cada arquivo conferido trava o script.
const cacheLinhas = new Map();
const cacheCita = new Map();
function linhasDe(blob) {
  if (!cacheLinhas.has(blob)) cacheLinhas.set(blob, linhas(blob));
  return cacheLinhas.get(blob);
}

function parecidas(a, b) {
  if (a.size === 0 || b.size === 0) return false;
  let iguais = 0;
  for (const linha of a) if (b.has(linha)) iguais += 1;
  return iguais / Math.max(a.size, b.size) >= SIMILARIDADE_MINIMA;
}

// Índice linha -> blobs da main, para não comparar todo par.
function indicePorLinha(naMain) {
  const indice = new Map();
  for (const blob of new Set(naMain.values())) {
    for (const linha of linhasDe(blob)) {
      if (!indice.has(linha)) indice.set(linha, new Set());
      indice.get(linha).add(blob);
    }
  }
  return indice;
}

// Teste 6: a main cita o caminho antigo em algum arquivo (sucessor declarado).
// É a prova mais forte de absorção intencional: "lib/supabase-env.ts, que não
// existe mais: a fonte única hoje é integrations/supabase/env.server.ts".
function citadoNaMain(naMain, caminho, cacheCita) {
  const partes = caminho.split("/");
  const nome = partes.pop();
  // A citacao costuma ser o caminho relativo dentro de src ("lib/supabase-env.ts"),
  // nao o nome solto: procurar so pelo nome acha tudo e o "sucessor" vira falso
  // positivo, escondendo orfao de verdade.
  const relativos = new Set([nome]);
  for (let i = 1; i < partes.length; i += 1) relativos.add(partes.slice(i).concat(nome).join("/"));

  for (const outro of naMain.keys()) {
    if (outro === caminho) continue;
    for (const alvo of relativos) {
      // A chave inclui o que foi procurado: indexar so pelo arquivo fazia a
      // resposta de um contaminar a consulta de outro.
      const chave = outro + "\u0000" + alvo;
      if (!cacheCita.has(chave)) {
        const texto = execFileSync("git", ["cat-file", "blob", "origin/main:" + outro], {
          encoding: "utf8",
          maxBuffer: 64 * 1024 * 1024,
        });
        cacheCita.set(chave, texto.includes(alvo));
      }
      if (cacheCita.get(chave)) return outro;
    }
  }
  return null;
}

function main() {
  if (!gitOk("rev-parse", "--verify", "origin/main")) {
    console.error("origin/main não encontrado — rode `git fetch origin` antes.");
    process.exit(2);
  }

  const lista = refs();
  if (lista.length === 0) {
    console.log("Nenhuma ref de resgate neste clone — nada a conferir.");
    return;
  }

  const naMain = blobsDaMain();
  const blobsConhecidos = new Set(naMain.values());
  const branchesRemotas = new Set(
    git("for-each-ref", "--format=%(refname:short)", "refs/remotes/origin")
      .split("\n")
      .filter((b) => b && b !== "origin/main" && b !== "origin/HEAD")
      .map((b) => b.replace(/^origin\//, "")),
  );
  const pendentes = new Map();
  const naFila = new Set();
  const indice = indicePorLinha(naMain);
  let arquivosConferidos = 0;

  for (const ref of lista) {
    // Só o que a ref ADICIONA em relação à main; o resto já é histórico comum.
    const saida = git("diff", "--name-only", "--diff-filter=A", `origin/main...${ref}`);
    for (const caminho of saida ? saida.split("\n").filter(Boolean) : []) {
      // Lixo do Windows, não é conteúdo.
      if (caminho.endsWith(":Zone.Identifier")) continue;
      arquivosConferidos += 1;

      const blob = git("rev-parse", `${ref}:${caminho}`);
      if (naMain.has(caminho) || blobsConhecidos.has(blob)) continue;

      // Teste 3+4: conteúdo igual ou quase igual a algum arquivo da main.
      // Comparação limitada aos mesmos caminhos/abas para não virar O(n²) de
      // 200 refs × 2 mil arquivos; a ref traz poucos arquivos por vez.
      const minhasLinhas = linhasDe(blob);
      let absorvido = false;
      const candidatos = new Set();
      for (const linha of minhasLinhas) {
        for (const b of indice.get(linha) ?? []) candidatos.add(b);
      }
      for (const outroBlob of candidatos) {
        if (outroBlob === blob) continue;
        if (parecidas(minhasLinhas, linhasDe(outroBlob))) {
          absorvido = true;
          if (DETALHADO) {
            const nome = [...naMain].find(([, b]) => b === outroBlob)?.[0] ?? outroBlob;
            console.log(`  ~ ${caminho} -> ${nome}`);
          }
          break;
        }
      }
      if (absorvido) continue;

      // Teste 5: a branch remota (PR aberta) ainda tem o arquivo.
      const branch = ref.replace(
        /^refs\/(autosave|autosave-conferido|autosave-bloqueado)\/(branches\/)?/,
        "",
      );
      const candidata = branchesRemotas.has(branch) ? branch : null;
      if (candidata && gitOk("cat-file", "-e", `origin/${candidata}:${caminho}`)) {
        naFila.add(caminho);
        continue;
      }

      // Teste 6: algum arquivo da main cita o nome antigo (sucessor declarado).
      const sucessor = citadoNaMain(naMain, caminho, cacheCita);
      if (sucessor) {
        if (DETALHADO) console.log(`  > ${caminho} citado em ${sucessor}`);
        continue;
      }

      if (REMOCOES.has(caminho)) {
        if (DETALHADO)
          console.log(`  > ${caminho} removido de proposito (remocoes-declaradas.json)`);
        continue;
      }

      if (!pendentes.has(caminho)) pendentes.set(caminho, []);
      pendentes.get(caminho).push(ref);
    }
  }

  console.log(
    `Conferidas ${lista.length} refs de resgate, ${arquivosConferidos} arquivo(s) adicionado(s).`,
  );

  if (DETALHADO) {
    for (const caminho of [...naMain.keys()].sort()) {
      if (caminho) console.log(`  ok ${caminho}`);
    }
  }

  if (naFila.size > 0) {
    console.log(
      `\n${naFila.size} arquivo(s) estão numa branch remota ainda existente (PR em andamento):`,
    );
    for (const caminho of [...naFila].sort()) console.log(`  fila ${caminho}`);
  }

  if (pendentes.size === 0) {
    console.log(
      "Nada órfão: todo arquivo das refs está na main (caminho, conteúdo ou similaridade) ou numa branch remota viva.",
    );
    return;
  }

  console.error(`\n${pendentes.size} arquivo(s) ÓRFÃOS — só existem nas refs de resgate:\n`);
  for (const [caminho, onde] of pendentes) {
    console.error(`- ${caminho}`);
    console.error(
      `    em: ${onde.slice(0, 3).join(", ")}${onde.length > 3 ? ` (+${onde.length - 3})` : ""}`,
    );
  }
  console.error(
    "\nPara ver o conteúdo: git show <ref>:<caminho>\n" +
      "Regra do AGENTS.md: não apague a ref antes de integrar o conteúdo ou provar que ficou obsoleto.",
  );
  process.exit(1);
}

main();
