/* Fahrdienst-App: zeigt Mitteilungen, auch wenn die App geschlossen ist. Speichert nichts zwischen. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const zeige = n => self.registration.showNotification(n.titel, { body:n.text, tag:'fahrt-' + n.id, renotify:true, requireInteraction:true, icon:'app-192.png', badge:'app-badge.png', vibrate:[300, 120, 300, 120, 300], data:{ id:n.id } });
const fenster = () => self.clients.matchAll({ type:'window', includeUncontrolled:true });
self.addEventListener('push', e => e.waitUntil((async () => {
  let l = [];
  try {
    const abo = await self.registration.pushManager.getSubscription();
    const r = await fetch('api.php?a=mitteilung', { method:'POST', cache:'no-store', credentials:'same-origin', headers:{ 'Content-Type':'application/json', 'X-Stoeckner':'1' }, body:JSON.stringify({ endpoint:abo ? abo.endpoint : '' }) });
    if (r.ok) l = (await r.json()).nachrichten || [];
  } catch { }
  if (!l.length) l = [{ id:'allgemein', titel:'Neues in der Fahrdienst-App', text:'Bitte die App öffnen.' }];
  await Promise.all(l.map(zeige));
  (await fenster()).forEach(c => c.postMessage('neu'));
})()));
self.addEventListener('message', e => { /* Demo: Mitteilung nach kurzer Zeit, damit man die App vorher schließen kann */
  if (e.data?.demo) e.waitUntil(new Promise(r => setTimeout(r, e.data.warten || 0)).then(() => zeige(e.data.demo)));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(fenster().then(l => { const f = l.find(c => /app\.html/.test(c.url)); return f ? f.focus() : self.clients.openWindow('app.html'); })); });
