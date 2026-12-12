import { defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'questmaker',
    compatibilityDate: '2026-09-25',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: '@tanstack/react-start/server-entry',
    domains: ['questmaker.studio'],
    workersDev: true,
    observability: { enabled: true },
  },
})
