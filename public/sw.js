// Minimal service worker so the app is installable. Web Push handler is added in Task 9.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
