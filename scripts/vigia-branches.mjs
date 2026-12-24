#!/usr/bin/env node
// Varredura de branches remotas sem PR.
//
// Regra do dono (§5): nenhum trabalho de outro agente pode se perder. Uma
// branch remota sem PR aberta e sem merge recente é trabalho parado — ou já
// absorvido pela main e ninguém apagou, ou abandonado no meio. Este script não
// decide nem apaga nada: lista o que precisa de olho humano e abre (ou
// atualiza) uma issue com o resultado.
//
// Uso: node scripts/vigia-branches.mjs   (precisa de `gh` autenticado)
//      VARIANTE=1 node scripts/vigia-branches.mjs  -> só imprime, não abre issue

import { execFileSync } from 'node:child_process';

const DIAS_CARENCIA = 7;
const TITULO_ISSUE = 'Vigia: branches no remoto que precisam de conferência';

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function gh(...args) {
  return execFileSync('gh', args, { encoding: 'utf8' }).trim();
}

function diasDesde(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  return Math.floor(ms / 86_400_000);
}

/** Commits que a branch tem e a main não tem. */
function commitsExclusivos(branch, base) {
  const saida = git('rev-list', '--count', `${base}..origin/${branch}`);
  return Number(saida) || 0;
}

/** Arquivos em que a branch difere da main, já descartando docs. */
function arquivosDeCodigo(branch, base) {
  const saida = git(
    'diff',
    '--name-only',
    `${base}...origin/${branch}`,
    '--',
    '.',
    ':!docs',
    ':!*.md',
    ':!graphify-out',
  );
  return saida ? saida.split('\n') : [];
}

function main() {
  const base = 'origin/main';
  const padrao = /^(claude|codex|copilot|devin|cursor|gemini|resgate)\//;

  const linhas = git(
    'for-each-ref',
    '--format=%(refname:short)|%(committerdate:iso-strict)',
    'refs/remotes/origin',
  )
    .split('\n')
    .map((l) => l.split('|'))
    .filter(([ref]) => ref !== 'origin' && ref !== 'origin/HEAD' && ref !== 'origin/main')
    .map(([ref, data]) => ({ nome: ref.replace('origin/', ''), data }));

  const comPR = new Set(
    JSON.parse(
      gh('pr', 'list', '--state', 'all', '--limit', '200', '--json', 'headRefName'),
    ).map((p) => p.headRefName),
  );

  const orfas = linhas
    .filter((b) => !comPR.has(b.nome))
    .map((b) => ({
      ...b,
      idade: diasDesde(b.data),
      commits: commitsExclusivos(b.nome, base),
      codigo: arquivosDeCodigo(b.nome, base),
    }))
    .filter((b) => b.idade >= DIAS_CARENCIA)
    .sort((a, b) => b.idade - a.idade);

  if (orfas.length === 0) {
    console.log(`Nenhuma branch remota órfã com ${DIAS_CARENCIA}+ dias.`);
    return;
  }

  const corpo = [
    `Branches no remoto **sem PR e sem movimento há ${DIAS_CARENCIA}+ dias**.`,
    'Cada uma precisa de um destino — integrar, arquivar em tag `arquivo/` ou provar que já está na `main` (regras do `AGENTS.md`).',
    '',
    '| Branch | Dias parada | Commits fora da main | Toca código? |',
    '| --- | --- | --- | --- |',
    ...orfas.map(
      (b) =>
        `| \`${b.nome}\`${padrao.test(b.nome) ? '' : ' _(sem prefixo de agente)_'} | ${b.idade} | ${b.commits} | ${
          b.codigo.length ? `sim (${b.codigo.length} arquivo[s])` : 'não, só doc'
        } |`,
    ),
    '',
    '> Varredura automática (`vigia-branches.yml`). Não apaga nada.',
  ].join('\n');

  if (process.env.VARIANTE === '1') {
    console.log(corpo);
    return;
  }

  const existente = JSON.parse(
    gh('issue', 'list', '--state', 'open', '--limit', '50', '--json', 'number,title').trim(),
  ).find((i) => i.title === TITULO_ISSUE);

  const repo = process.env.REPO ?? process.env.GITHUB_REPOSITORY;
  const arquivo = `${process.env.RUNNER_TEMP ?? '/tmp'}/vigia-branches.md`;
  execFileSync('bash', ['-c', `cat > ${JSON.stringify(arquivo)} <<'FIM'\n${corpo}\nFIM`]);

  if (existente) {
    gh('issue', 'edit', String(existente.number), '--repo', repo, '--body-file', arquivo);
    console.log(`Atualizada a issue #${existente.number} com ${orfas.length} branch(es).`);
  } else {
    gh('issue', 'create', '--repo', repo, '--title', TITULO_ISSUE, '--body-file', arquivo);
    console.log(`Aberta issue com ${orfas.length} branch(es).`);
  }
}

main();
