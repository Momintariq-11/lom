import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('lomDesktop', {
  platform: process.platform,
  arch: process.arch,
});
