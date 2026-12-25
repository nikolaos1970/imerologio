// Ημερολόγιο Καθηγητή — Copyright (C) 2026 Νικόλαος Παπανικολόπουλος Ι. — GPL-3.0-or-later (βλέπε LICENSE)
// Service worker: προσωρινή αποθήκευση (offline) και ενημέρωση ΜΟΝΟ μετά από επιλογή του χρήστη.
// Το V πρέπει να συμφωνεί με το VER στο index.html· αυξήστε το για κάθε νέα έκδοση.
const V="1.9",C="imerologio-"+V,F=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:"reload"})))))});
self.addEventListener("message",e=>{if(e.data==="SKIP")self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
