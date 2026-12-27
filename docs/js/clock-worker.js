// Wakes the scheduler. Workers keep going when the tab is in the background; page timers don't.
let timer = null;
self.onmessage = e => { clearInterval(timer); if (e.data) timer = setInterval(() => self.postMessage(0), 25); };
