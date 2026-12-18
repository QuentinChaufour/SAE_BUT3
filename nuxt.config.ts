// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    'nuxt-auth-utils',
    '@nuxt/test-utils/module',
    '@pinia/nuxt',
    'nuxt-api-shield'
  ],

  devtools: {
    enabled: true
  },

  css: ['~/assets/css/main.css'],

  runtimeConfig: {
    uploadDir: process.env.UPLOAD_DIR || '/tmp/uploads'
  },

  routeRules: {
    '/': { prerender: true }
  },

  compatibilityDate: '2026-06-30',

  nitro: {
    storage: {
      shield: { driver: 'fs', base: '.shield' }
    },
    experimental: { openAPI: true, tasks: true },
    scheduledTasks: {
      '*/15 * * * *': ['shield:cleanBans'],
      '0 0 * * *': ['shield:cleanIpData']
    }
  },

  vite: {
    server: {
      watch: {
        usePolling: true,
        interval: 10
      }
    },
    optimizeDeps: {
      include: [
        'read-excel-file/browser',
        'zod/v4'
      ]
    }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  // Si jamais l'application est cachée derrière un reverse proxy, il faudra activer une option :
  // -> https://nuxt.com/modules/api-shield#behind-a-proxy-or-cdn
  nuxtApiShield: {
    limit: {
      max: 20, // requests allowed ...
      duration: 20, // ... per this many seconds
      ban: 10 * 60 // seconds an IP is banned after going over the limit
    }
  }
})
