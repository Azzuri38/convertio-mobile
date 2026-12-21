const key = 'forma-v2.4.3'
const files = ['./','index.html','app.js','style.css','pdf.js','maximum.js','worker.js','draw.js','manifest.webmanifest','documents.js','pages.js','reader.js','reader-worker.js','pdf-lib.min.js','stack.svg','forma-180.png','forma-192.png','forma-512.png']
self.addEventListener('install', e => e.waitUntil(caches.open(key).then(c => c.addAll(files.map(path => new Request(path,{cache:'reload'}))))))
self.addEventListener('message', e => {
  if(e.data === 'activate') e.waitUntil(self.skipWaiting())
})
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
  if(e.request.method === 'GET')
    e.respondWith(caches.open(key).then(async c => await c.match(e.request,{ignoreSearch:true}) || fetch(e.request)))
})
