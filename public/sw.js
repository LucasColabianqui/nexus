/*
 * Service worker do Nexus: o app abre sem internet depois da primeira visita. Os dados não passam por aqui (ficam no
 * localStorage e, os arquivos dos materiais, no IndexedDB); este arquivo só guarda o "casco" do app.
 *
 * - Página (navegação): rede primeiro, para pegar a versão nova; sem rede, a última guardada. A cada abertura com
 *   rede, todos os arquivos do app (a lista do build, casco.json) entram no cache e os da versão velha saem.
 * - /assets/ (JS e CSS do build, com hash no nome): do cache; o nome muda a cada versão, então nunca fica velho.
 * - Ícones, marca, manifesto e fontes do Google: do cache, atualizando por trás.
 * - /api/ (IA, Google Calendar) e todo o resto: sempre da rede, nunca guardado.
 *
 * Só é registrado no build (main.tsx); no `npm run dev` ele se desregistra, para não servir módulos velhos.
 */
const CACHE = 'nexus-casco-v1'
/**
 * O servidor marca as respostas com "Vary: Origin". Os arquivos guardados de antemão foram pedidos sem Origin, e o
 * navegador pede os módulos JS com Origin: sem ignorar o Vary, o cache não reconheceria o mesmo arquivo.
 */
const SEM_VARY = { ignoreVary: true }
const FIXOS = ['/manifest.webmanifest', '/icones/nexus-192.png', '/icones/nexus-512.png', '/icones/apple-touch-icon.png']

/** Os arquivos do build que a página pede direto (script, CSS e modulepreload). */
const assetsDe = (html) => [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]))]

/**
 * Guarda a página nova e todos os arquivos do app (a lista do build, /casco.json: inclusive os que carregam depois,
 * como o 3D do Jogador). Os da versão velha saem. Sem a lista, fica com os que a página pede direto.
 */
async function renovarCasco(pagina) {
  const c = await caches.open(CACHE)
  const html = await pagina.clone().text()
  await c.put('/', pagina)
  let lista = null
  try {
    const r = await fetch('/casco.json', { cache: 'no-store' })
    if (r.ok) lista = await r.json()
  } catch {
    lista = null
  }
  const completa = Array.isArray(lista)
  const usados = completa ? lista : assetsDe(html)
  await Promise.all(usados.map((u) => c.match(u, SEM_VARY).then((g) => g || c.add(u).catch(() => undefined))))
  if (!completa) return
  const manter = new Set(usados)
  for (const req of await c.keys()) {
    const caminho = new URL(req.url).pathname
    if (caminho.startsWith('/assets/') && !manter.has(caminho)) await c.delete(req)
  }
}

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    (async () => {
      const c = await caches.open(CACHE)
      await c.addAll(FIXOS)
      const pagina = await fetch('/', { cache: 'no-store' })
      if (pagina.ok) await renovarCasco(pagina)
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('nexus-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

/** Guarda uma cópia da resposta (só as boas: 200 do próprio site ou as opacas das fontes). */
function guardar(req, resp) {
  if (resp && (resp.ok || resp.type === 'opaque')) {
    const copia = resp.clone()
    caches.open(CACHE).then((c) => c.put(req, copia))
  }
  return resp
}

/** Do cache na hora, se tiver; a rede atualiza por trás para a próxima vez. */
async function doCacheAtualizando(ev) {
  const guardada = await caches.match(ev.request, SEM_VARY)
  const daRede = fetch(ev.request)
    .then((r) => guardar(ev.request, r))
    .catch(() => undefined)
  if (guardada) {
    ev.waitUntil(daRede)
    return guardada
  }
  return (await daRede) ?? Response.error()
}

self.addEventListener('fetch', (ev) => {
  const req = ev.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  const mesmoSite = url.origin === self.location.origin

  if (mesmoSite && url.pathname.startsWith('/api/')) return

  if (req.mode === 'navigate' && mesmoSite) {
    ev.respondWith(
      fetch(req)
        .then((r) => {
          // A página é uma só (as telas são #/rotas): guarda como "/".
          if (r.ok) ev.waitUntil(renovarCasco(r.clone()))
          return r
        })
        .catch(async () => (await caches.match('/', SEM_VARY)) ?? Response.error()),
    )
    return
  }

  if (mesmoSite && url.pathname.startsWith('/assets/')) {
    ev.respondWith(caches.match(req, SEM_VARY).then((g) => g ?? fetch(req).then((r) => guardar(req, r))))
    return
  }

  if (mesmoSite && (url.pathname.startsWith('/icones/') || url.pathname.startsWith('/marca/') || url.pathname === '/manifest.webmanifest')) {
    ev.respondWith(doCacheAtualizando(ev))
    return
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    ev.respondWith(doCacheAtualizando(ev))
  }
})
