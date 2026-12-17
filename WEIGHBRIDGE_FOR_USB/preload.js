const { contextBridge, ipcRenderer } = require('electron');

const ALLOWED_ON_CHANNELS = new Set([
  'diagnostic-log',
  'live-frame',
  'live-feed-stopped',
  'live-feed-error',
  'scale-status',
  'scale-data',
]);

const ALLOWED_SEND_CHANNELS = new Set(['set-camera-auth', 'retry-scale']);
const ALLOWED_INVOKE_CHANNELS = new Set([
  'get-snapshot',
  'start-live-feed',
  'stop-live-feed',
  'run-local-ai',
]);

contextBridge.exposeInMainWorld('electron', {
  on: (channel, callback) => {
    if (!ALLOWED_ON_CHANNELS.has(channel)) return;
    ipcRenderer.on(channel, (_event, ...args) => callback(...args));
  },
  send: (channel, data) => {
    if (!ALLOWED_SEND_CHANNELS.has(channel)) return;
    ipcRenderer.send(channel, data);
  },
  invoke: (channel, ...args) => {
    if (!ALLOWED_INVOKE_CHANNELS.has(channel)) {
      return Promise.reject(new Error(`Disallowed IPC channel: ${channel}`));
    }
    return ipcRenderer.invoke(channel, ...args);
  },
});
