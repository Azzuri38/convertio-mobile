const key = 'convertio-v3'
const files = ['./','index.html','app.js','style.css','pdf.js','worker.js','draw.js','manifest.webmanifest','stack.svg','180.png','192.png','512.png']
self.addEventListener('install', e => e.waitUntil(caches.open(key).then(c => c.addAll(files.map(path => new Request(path,{cache:'reload'}))))))
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
  if(e.request.method === 'GET')
    e.respondWith(caches.open(key).then(async c => await c.match(e.request,{ignoreSearch:true}) || fetch(e.request)))
})
