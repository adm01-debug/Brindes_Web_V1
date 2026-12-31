#!/usr/bin/env node
/**
 * Conta o tamanho do sistema pelos proprios arquivos e grava os numeros em
 * blocos marcados nos documentos (E111). `--check` sai com 1 se algum bloco
 * divergir do repositorio. Nao le o banco de producao.
 *
 * Uso: node scripts/docs-numeros.mjs         (regrava os blocos)
 *      node scripts/docs-numeros.mjs --check (so confere)
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const INICIO = "<!-- docs-numeros:inicio -->";
const FIM = "<!-- docs-numeros:fim -->";

function contarRecursivo(dir, filtro) {
  const base = join(ROOT, dir);
  if (!existsSync(base)) return 0;
  let n = 0;
  for (const entrada of readdirSync(base, { withFileTypes: true })) {
    if (entrada.isDirectory()) n += contarRecursivo(join(dir, entrada.name), filtro);
    else if (filtro(entrada.name)) n++;
  }
  return n;
}

function contar(dir, filtro) {
  const base = join(ROOT, dir);
  if (!existsSync(base)) return 0;
  let n = 0;
  for (const entrada of readdirSync(base, { withFileTypes: true })) {
    if (!entrada.isDirectory() && filtro(entrada.name)) n++;
  }
  return n;
}

function numeros() {
  return {
    migrations: contar("supabase/migrations", (n) => n.endsWith(".sql")),
    testes: contarRecursivo("src", (n) => /\.test\.tsx?$/.test(n)),
    modulos: contar("src/lib", (n) => /\.(ts|tsx)$/.test(n) && !/\.test\./.test(n)),
    hooks: contar("src/hooks", (n) => /^use-.*\.(ts|tsx)$/.test(n)),
  };
}

function bloco(n) {
  return [
    INICIO,
    "<!-- gerado por `npm run docs:numeros`; nao editar a mao -->",
    "",
    "| Item | Quantidade |",
    "| --- | --- |",
    `| Migrations (\`supabase/migrations/*.sql\`) | ${n.migrations} |`,
    `| Arquivos de teste (\`src/**/*.test.ts(x)\`) | ${n.testes} |`,
    `| Modulos de logica (\`src/lib/*.ts(x)\`, sem testes) | ${n.modulos} |`,
    `| Hooks (\`src/hooks/use-*.ts(x)\`) | ${n.hooks} |`,
    "",
    FIM,
  ].join("\n");
}

const ARQUIVOS = ["docs/README.md", "docs/BANCO-DE-DADOS.md"];

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes("--check");
  const n = numeros();
  const esperado = bloco(n);
  let erro = false;
  for (const caminho of ARQUIVOS) {
    const abs = join(ROOT, caminho);
    const texto = readFileSync(abs, "utf8");
    const i = texto.indexOf(INICIO);
    const f = texto.indexOf(FIM);
    if (i < 0 || f < 0 || f < i) {
      console.error(`erro: ${caminho}: bloco de numeros ausente`);
      erro = true;
      continue;
    }
    const atual = texto.slice(i, f + FIM.length);
    if (atual === esperado) {
      if (!check) console.log(`${caminho}: em dia`);
      continue;
    }
    if (check) {
      console.error(`erro: ${caminho} esta com numero velho. Rode \`npm run docs:numeros\`.`);
      erro = true;
    } else {
      writeFileSync(abs, texto.slice(0, i) + esperado + texto.slice(f + FIM.length));
      console.log(`${caminho}: atualizado`);
    }
  }
  if (!check) console.log(JSON.stringify(n));
  process.exit(erro ? 1 : 0);
}
