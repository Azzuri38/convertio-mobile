const key = 'convertio-v2.2.0'
const files = ['./','index.html','app.js','style.css','pdf.js','worker.js','draw.js','manifest.webmanifest','documents.js','pages.js','reader.js','reader-worker.js','pdf-lib.min.js','stack.svg','180.png','192.png','512.png']
self.addEventListener('install', e => e.waitUntil(caches.open(key).then(c => c.addAll(files.map(path => new Request(path,{cache:'reload'}))))))
self.addEventListener('message', e => {
  if(e.data === 'activate') e.waitUntil(self.skipWaiting())
})
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
  if(e.request.method === 'GET')
    e.respondWith(caches.open(key).then(async c => await c.match(e.request,{ignoreSearch:true}) || fetch(e.request)))
})
