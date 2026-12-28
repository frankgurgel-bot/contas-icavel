/* ============================================================
   SERVICE WORKER — o que faz o app ser INSTALÁVEL
   Dr. Frank, 30/12/2026 — "no celular novo não apareceu a opção Instalar"
   ------------------------------------------------------------
   No Android (Chrome), o navegador só oferece "Instalar app" quando o site
   tem TRÊS coisas ao mesmo tempo:
     1. um manifest com nome, ícones 192 e 512 e display standalone  ✅ já tinha
     2. ser servido por HTTPS                                        ✅ tem
     3. um SERVICE WORKER com um listener de "fetch"                 ❌ FALTAVA
   Era por isso que num aparelho novo o botão não aparecia.

   AQUI A REGRA DE OURO É: NÃO GUARDAR O SISTEMA EM CACHE.
   O Contas a Receber é um único arquivo (index.html) que muda a cada
   publicação; se o service worker guardasse o HTML, o celular continuaria
   abrindo a versão velha por dias — e o Dr. Frank já perdeu rodadas com
   cache de navegador. Então:
     · para NAVEGAR (o HTML): rede primeiro, sem cache. Se a rede falhar,
       nada é servido do cache (as telas internas são todas no mesmo arquivo).
     · arquivos ESTÁTICOS com endereço versionado (?v=3) e ícones: cache
       primeiro, porque o endereço já muda quando o arquivo muda.
   ============================================================ */

const CACHE = 'icavel-estatico-v1';
const ESTATICOS = [
  '/icon-192.png', '/icon-512.png',
  '/icon-maskable-192.png', '/icon-maskable-512.png',
  '/apple-touch-icon.png', '/favicon.ico'
];

self.addEventListener('install', (e)=>{
  /* assume o controle sem esperar a próxima visita */
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(ESTATICOS.map(u => c.add(u).catch(()=>null))))
      .catch(()=>null)
  );
});

self.addEventListener('activate', (e)=>{
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .catch(()=>null)
  );
});

self.addEventListener('fetch', (e)=>{
  const req = e.request;
  if(req.method !== 'GET') return;

  let url;
  try{ url = new URL(req.url); }catch(_){ return; }

  /* chamadas ao banco (Supabase) e ao login: NUNCA passam pelo cache */
  if(url.origin !== self.location.origin) return;

  /* o app em si (HTML, a raiz): SEMPRE da rede — o arquivo muda a cada publicação */
  const ehApp = req.mode === 'navigate'
    || url.pathname === '/' || url.pathname === '/index.html'
    || /\.html$/.test(url.pathname);
  if(ehApp){
    e.respondWith(
      fetch(req).catch(() => caches.match(req).then(r => r || Response.error()))
    );
    return;
  }

  /* estáticos (ícones, favicon): cache primeiro */
  if(/\.(png|ico|jpe?g|svg|webp|woff2?)$/i.test(url.pathname)){
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if(res && res.ok){ const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)).catch(()=>null); }
        return res;
      }).catch(() => hit || Response.error()))
    );
    return;
  }
  /* qualquer outra coisa: rede, sem cache */
});
