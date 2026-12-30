const { contextBridge, ipcRenderer } = require('electron');

const ALLOWED_ON_CHANNELS = new Set([
  'diagnostic-log',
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
  'run-local-ai', 'confirm-plate',
]);

function subscribe(channel, callback) {
  if (!ALLOWED_ON_CHANNELS.has(channel) || typeof callback !== 'function') {
    return () => {};
  }
  const listener = (_event, ...args) => callback(...args);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

function sendMessage(channel, data) {
  if (!ALLOWED_SEND_CHANNELS.has(channel)) return;
  ipcRenderer.send(channel, data);
}

function invokeChannel(channel, ...args) {
  if (!ALLOWED_INVOKE_CHANNELS.has(channel)) {
    return Promise.reject(new Error(`Disallowed IPC channel: ${channel}`));
  }
  return ipcRenderer.invoke(channel, ...args);
}

const electronAPI = {
  on: subscribe,
  send: sendMessage,
  invoke: invokeChannel,
  setCameraAuth: (creds) => sendMessage('set-camera-auth', creds),
  retryScale: () => sendMessage('retry-scale'),
  getSnapshot: (ip, port) => invokeChannel('get-snapshot', ip, port),
  startLiveFeed: (ip) => invokeChannel('start-live-feed', ip),
  stopLiveFeed: () => invokeChannel('stop-live-feed'),
  confirmPlate: (payload) => invokeChannel('confirm-plate', payload),
  runLocalAI: (payload) => invokeChannel('run-local-ai', payload),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);
contextBridge.exposeInMainWorld('electron', {
  on: subscribe,
  send: sendMessage,
  invoke: invokeChannel,
});
