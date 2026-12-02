/**
 * Monta a saída do Vercel (Build Output API v3) depois do `vite build --mode vercel`:
 *
 * - .vercel/output/static: o app (o dist inteiro, com o service worker e a lista do casco);
 * - .vercel/output/functions/api/<rota>.func: a API (src/servidor/vercel.ts), empacotada num só .mjs com tudo o que
 *   usa, uma cópia por rota (acesso, assistente, estado, material e flashcards);
 * - .vercel/output/config.json: as rotas e o cache (o service worker nunca fica velho; /assets/ fica para sempre).
 *
 * Assim o Vercel não precisa compilar TypeScript: ele recebe tudo pronto. Rodar com `npm run build:vercel`.
 */
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const SAIDA = '.vercel/output'
const TEMP = '.vercel/funcao'
const ROTAS = ['acesso', 'assistente', 'assistente/estado', 'assistente/material', 'assistente/cartoes']

await rm(SAIDA, { recursive: true, force: true })
await mkdir(`${SAIDA}/static`, { recursive: true })
await cp('dist', `${SAIDA}/static`, { recursive: true })

// A API num só arquivo ES, para o Node 22 do Vercel.
await build({
  configFile: false,
  logLevel: 'warn',
  build: {
    ssr: 'src/servidor/vercel.ts',
    outDir: TEMP,
    emptyOutDir: true,
    target: 'node22',
    minify: false,
    rollupOptions: { output: { format: 'es', entryFileNames: 'index.mjs' } },
  },
  ssr: { noExternal: true, target: 'node' },
})

for (const rota of ROTAS) {
  const pasta = `${SAIDA}/functions/api/${rota}.func`
  await mkdir(pasta, { recursive: true })
  await cp(`${TEMP}/index.mjs`, `${pasta}/index.mjs`)
  // A IA (principalmente os flashcards de um material) pode levar mais que os 10 s padrão.
  await writeFile(
    `${pasta}/.vc-config.json`,
    JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 60 }, null, 2),
  )
}
await rm(TEMP, { recursive: true, force: true })

await writeFile(
  `${SAIDA}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: '^/sw\\.js$', headers: { 'cache-control': 'no-cache' }, continue: true },
        { src: '^/(index\\.html|manifest\\.webmanifest|casco\\.json)?$', headers: { 'cache-control': 'no-cache' }, continue: true },
        { src: '^/assets/(.*)$', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
        { handle: 'filesystem' },
      ],
    },
    null,
    2,
  ),
)
console.log(`Saída do Vercel pronta em ${SAIDA} (${ROTAS.length} rotas da API).`)
