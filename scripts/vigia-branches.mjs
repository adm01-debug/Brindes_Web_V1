#!/usr/bin/env node
// Varredura de branches remotas sem PR.
//
// Regra do dono (§5): nenhum trabalho de outro agente pode se perder. Uma
// branch remota sem PR aberta e sem movimento é trabalho parado — ou já
// absorvido pela main e ninguém apagou, ou abandonado no meio. Este script não
// decide nem apaga nada: lista o que precisa de olho humano e abre (ou
// atualiza) uma issue com o resultado.
//
// Uso: node scripts/vigia-branches.mjs   (precisa de `gh` autenticado)
//      DIAS=0 VARIANTE=1 node scripts/vigia-branches.mjs  -> imprime, não abre issue

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DIAS_CARENCIA = Number(process.env.DIAS ?? 7);
const TITULO_ISSUE = "Vigia: branches no remoto que precisam de conferência";

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function gh(...args) {
  return execFileSync("gh", args, { encoding: "utf8" }).trim();
}

function diasDesde(iso) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

function commitsExclusivos(branch) {
  return Number(git("rev-list", "--count", `origin/main..origin/${branch}`)) || 0;
}

// Squash-merge esconde a absorção: os commits da branch nunca são ancestrais da
// main, mesmo com o conteúdo todo lá. A prova é arquivo a arquivo — se todo
// arquivo que a branch toca tem o mesmo conteúdo na main, a branch já cumpriu
// o papel e só a ref sobrou.
function absorvidaNaMain(branch) {
  const tocados = git("diff", "--name-only", `origin/main...origin/${branch}`)
    .split("\n")
    .filter(Boolean);
  if (tocados.length === 0) return true;
  for (const caminho of tocados) {
    const daMain = blobOuNulo(`origin/main:${caminho}`);
    const daBranch = blobOuNulo(`origin/${branch}:${caminho}`);
    if (daMain !== daBranch) return false;
  }
  return true;
}

function blobOuNulo(rev) {
  try {
    return git("rev-parse", rev);
  } catch {
    return null;
  }
}

function arquivosDeCodigo(branch) {
  const saida = git(
    "diff",
    "--name-only",
    `origin/main...origin/${branch}`,
    "--",
    ".",
    "!:docs",
    ":!*.md",
    ":!graphify-out",
  );
  return saida ? saida.split("\n").filter(Boolean) : [];
}

function main() {
  const linhas = git(
    "for-each-ref",
    "--format=%(refname:short)|%(committerdate:iso-strict)",
    "refs/remotes/origin",
  )
    .split("\n")
    .map((l) => l.split("|"))
    .filter(([ref]) => !["origin", "origin/HEAD", "origin/main"].includes(ref))
    .map(([ref, data]) => ({ nome: ref.replace(/^origin\//, ""), data }));

  const prs = JSON.parse(
    gh("pr", "list", "--state", "all", "--limit", "200", "--json", "headRefName,state,number"),
  );
  // Só PR ABERTA segura a branch. `--state all` sozinho era o defeito: PR
  // fechada sem merge e PR mergeada deixavam a branch invisível para sempre —
  // a #165 foi mergeada e a branch ficou no remoto sem ninguém ver.
  const abertas = new Set(prs.filter((p) => p.state === "OPEN").map((p) => p.headRefName));

  const orfas = linhas
    .filter((b) => !abertas.has(b.nome))
    .map((b) => ({
      ...b,
      idade: diasDesde(b.data),
      commits: commitsExclusivos(b.nome),
      absorvida: absorvidaNaMain(b.nome),
    }))
    .filter((b) => b.idade >= DIAS_CARENCIA)
    .sort((a, b) => b.idade - a.idade);

  for (const b of orfas) b.codigo = arquivosDeCodigo(b.nome);

  if (orfas.length === 0) {
    console.log(`Nenhuma branch remota órfã com ${DIAS_CARENCIA}+ dias.`);
    return;
  }

  const corpo = [
    `Branches no remoto **sem PR e sem movimento há ${DIAS_CARENCIA}+ dias**.`,
    "Cada uma precisa de um destino — integrar, arquivar em tag `arquivo/` ou provar que já está na `main` (regras do `AGENTS.md`).",
    "",
    "| Branch | Dias parada | Commits fora da main | Toca código? | Situação |",
    "| --- | --- | --- | --- | --- |",
    ...orfas.map(
      (b) =>
        `| \`${b.nome}\` | ${b.idade} | ${b.commits} | ${
          b.codigo.length ? `sim (${b.codigo.length} arquivo[s])` : "não, só doc"
        } | ${
          b.absorvida ? "PR mergeada, conteúdo na main — só a ref sobrou" : "precisa de destino"
        } |`,
    ),
    "",
    "> Varredura automática (`vigia-branches.yml`). Não apaga nada.",
  ].join("\n");

  if (process.env.VARIANTE === "1") {
    console.log(corpo);
    return;
  }

  const existente = JSON.parse(
    gh("issue", "list", "--state", "open", "--limit", "50", "--json", "number,title"),
  ).find((i) => i.title === TITULO_ISSUE);

  const repo = process.env.GITHUB_REPOSITORY ?? process.env.REPO;
  const arquivo = join(tmpdir(), "vigia-branches.md");
  writeFileSync(arquivo, `${corpo}\n`);

  if (existente) {
    gh("issue", "edit", String(existente.number), "--repo", repo, "--body-file", arquivo);
    console.log(`Atualizada a issue #${existente.number} com ${orfas.length} branch(es).`);
  } else {
    gh("issue", "create", "--repo", repo, "--title", TITULO_ISSUE, "--body-file", arquivo);
    console.log(`Aberta issue com ${orfas.length} branch(es).`);
  }
}

main();
