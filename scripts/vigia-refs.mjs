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
// Critério (dois testes, ambos por conteúdo, nunca por nome de branch):
//
//   1. caminho: a main tem o arquivo?               -> `main:<caminho>` existe
//   2. conteúdo: a main tem o mesmo conteúdo?       -> o blob está na main
//
// Caminho ausente na main + blob ausente na main = trabalho que só existe no
// resgate. Aí o script falha (exit 1) e diz qual ref tem, para alguém decidir.
// Blob presente na main com outro caminho (arquivo renomeado/movido) conta
// como absorvido: o conteúdo sobreviveu.
//
// NÃO apaga ref nenhuma. Só lê.
//
// Uso: node scripts/vigia-refs.mjs
//      DETALHADO=1 node scripts/vigia-refs.mjs   -> lista cada arquivo conferido

import { execFileSync } from "node:child_process";

const REFS = ["refs/autosave", "refs/autosave-conferido", "refs/autosave-bloqueado", "refs/prhead"];
const DETALHADO = process.env.DETALHADO === "1";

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
  const pendentes = new Map();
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

  if (pendentes.size === 0) {
    console.log("Nada exclusivo: todo arquivo das refs já está na main (caminho ou conteúdo).");
    return;
  }

  console.error(`\n${pendentes.size} arquivo(s) que só existem nas refs de resgate:\n`);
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
