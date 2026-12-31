#!/usr/bin/env node
/**
 * Guarda de consistencia do package-lock.json.
 *
 * `npm ci` so descobre que o lock esta defasado depois de abortar, e no CI isso
 * chega como falha opaca. Este script confere se as dependencias declaradas no
 * package.json existem no lock e se a versao travada satisfaz a faixa, dizendo
 * exatamente qual pacote ficou para tras. A saida usa `arquivo:linha` para o
 * GitHub Actions transformar em anotacao no arquivo.
 *
 * Escopo: dependencias diretas do package.json. `npm ci` segue como prova final.
 *
 * Uso:
 *   node scripts/check-lockfile.mjs           -> falha (codigo 1) se divergir.
 *   node scripts/check-lockfile.mjs --aviso   -> so avisa (usado no `preinstall`,
 *     porque `npm install` ainda vai regenerar o lock logo depois).
 *   node scripts/check-lockfile.mjs --estrito -> tambem falha se existir bun.lock
 *     (E086). Fora do fluxo padrao ate a decisao D16: instalacao por outro
 *     gerenciador pode deixar o arquivo la sem o codigo ter mudado.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT_PKG = "package.json";
const LOCK = "package-lock.json";
const GRUPOS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];

function lerJson(relativo) {
  return JSON.parse(readFileSync(join(ROOT, relativo), "utf8"));
}

/** Linha do package.json onde a dependencia aparece (anotacao do Actions). */
function linhaNoManifesto(manifesto, nome) {
  const linhas = manifesto.split("\n");
  const alvo = new RegExp(`"${nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"\\s*:`);
  const indice = linhas.findIndex((linha) => alvo.test(linha));
  return indice >= 0 ? indice + 1 : 1;
}

const manifesto = readFileSync(join(ROOT, ROOT_PKG), "utf8");
let pkg;
let lock;
try {
  pkg = JSON.parse(manifesto);
  lock = lerJson(LOCK);
} catch (erro) {
  console.error(`${ROOT_PKG}:1 — falha ao ler ${ROOT_PKG} ou ${LOCK}: ${erro.message}`);
  process.exit(1);
}

const travadas = new Map();
for (const [chave, entrada] of Object.entries(lock.packages ?? {})) {
  // Apenas o caminho raiz de cada pacote (aninhados sao consequencia dele).
  if (chave.startsWith("node_modules/") && !chave.slice(1).includes("node_modules/")) {
    if (entrada?.version) travadas.set(chave.slice("node_modules/".length), entrada.version);
  }
}

// `semver` só existe depois do install, e no CI o check roda antes dele. Para
// não depender de node_modules, aceita as formas usuais quando a versão travada
// já bate (iguais), e valida o resto com semver quando ele está disponível.
let semver = null;
try {
  semver = createRequire(join(ROOT, "package.json"))("semver");
} catch {
  semver = null;
}

/** Comparação sem dependência: cobre `^`, `~`, `*`, `x` e versão exata. */
function satisfaz(faixa, versao) {
  const alvo = String(faixa).trim();
  if (/^(\*|x|latest|)$/.test(alvo)) return true;
  if (alvo === versao) return true;

  const partes = versao.split("-")[0].split(".").map(Number);
  const casar = alvo.match(/^(\^|~|>=|<=|>|<|=)?v?(\d+)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?/i);
  if (!casar) return null; // faixa fora do padrão: sem opinião.
  const [, operador = "=", maior, menor, patch] = casar;
  const [a, b, c] = partes;
  const m = Number(menor ?? 0);
  const p = patch === undefined || patch === "x" || patch === "*" ? null : Number(patch);
  const coringaMenor = menor === undefined || menor === "x" || menor === "*";

  if (coringaMenor) return operador === "=" ? a === Number(maior) : a >= Number(maior);
  if (p === null)
    return operador === "="
      ? a === Number(maior) && b === m
      : a > Number(maior) || (a === Number(maior) && b >= m);

  const cmp = (x, y) => (x > y ? 1 : x < y ? -1 : 0);
  const atual = cmp(a, Number(maior)) || cmp(b, m) || cmp(c, p);
  switch (operador) {
    case "^":
      if (atual < 0) return false;
      if (Number(maior) > 0) return a === Number(maior);
      if (m > 0) return a === 0 && b === m;
      return a === 0 && b === 0 && c === p;
    case "~":
      return atual >= 0 && a === Number(maior) && b === m;
    case ">=":
      return atual >= 0;
    case "<=":
      return atual <= 0;
    case ">":
      return atual > 0;
    case "<":
      return atual < 0;
    default:
      return atual === 0;
  }
}
const problemas = [];
for (const grupo of GRUPOS) {
  for (const [nome, faixa] of Object.entries(pkg[grupo] ?? {})) {
    const linha = linhaNoManifesto(manifesto, nome);
    // Pacotes locais (file:/link:/workspace:) nao tem versao publicada.
    if (/^(file|link|workspace):/.test(String(faixa))) continue;

    const travada = travadas.get(nome);
    if (!travada) {
      problemas.push(`${ROOT_PKG}:${linha} — ${nome} (${grupo} "${faixa}") nao esta no ${LOCK}`);
      continue;
    }

    // Faixa não comparável (tag git, URL, alias `npm:`): sem opinião.
    let ok = satisfaz(faixa, travada);
    if (ok === null) continue;
    if (ok && semver) {
      try {
        ok = semver.satisfies(travada, faixa);
      } catch {
        ok = true;
      }
    }
    if (!ok) {
      problemas.push(
        `${ROOT_PKG}:${linha} — ${nome} esta travado em ${travada}, fora da faixa "${faixa}"`,
      );
    }
  }
}

// E086: o projeto instala com npm (CI, Vercel e docs/OPERACAO.md). Um
// `bun.lock` na raiz volta a divergir em silencio das versoes testadas. A
// guarda so vale com `--estrito`; no `preinstall` (--aviso) e no CI de hoje
// ela fica muda, porque dependencia instalada por outro gerenciador pode
// deixar o arquivo la sem que o codigo tenha mudado.
const BUN_LOCK = join(ROOT, "bun.lock");
const guardaBun = process.argv.includes("--estrito") && existsSync(BUN_LOCK);
if (guardaBun) {
  console.error(
    "erro: bun.lock existe na raiz. O projeto instala com npm (package-lock.json); remova o bun.lock e o bunfig.toml e use `npm install`.",
  );
}

const apenasAviso = process.argv.includes("--aviso");

if (problemas.length > 0 || guardaBun) {
  for (const problema of problemas) console.error(`${apenasAviso ? "aviso" : "erro"}: ${problema}`);
  const detalhe =
    problemas.length > 0
      ? `${problemas.length} divergencia(s) entre ${ROOT_PKG} e ${LOCK}. Rode \`npm install\` e commite o lock; \`npm ci\` falha sem isso.`
      : "conferencia em modo --estrito nao passou (veja o erro acima).";
  if (apenasAviso) {
    console.error(`\n${detalhe}`);
    process.exit(0);
  }
  console.error(`\n${detalhe}`);
  process.exit(1);
}

console.log(`${LOCK} em sincronia com ${ROOT_PKG}.`);
