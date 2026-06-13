// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },



  modules: [
    '@nuxthub/core',
    '@nuxt/fonts',
    '@nuxt/icon',
    '@nuxtjs/tailwindcss',
    'nuxt-auth-utils',
    '@pinia/nuxt',
  ],

  icon: {
    customCollections: [
      {
        prefix: 'npr',
        dir: './app/assets/icons',
      },
    ],
  },

  hub: {
    database: true,
    kv: true,
  },

  // Private values are overridden at runtime by matching NUXT_* env vars.
  // e.g. NUXT_NCM_API_KEY → runtimeConfig.ncmApiKey
  runtimeConfig: {
    adminSecretKey: '',
    ncmApiKey: '',
    ncmApiV1Url: 'https://portal.nepalcanmove.com/api/v1',
    ncmApiV2Url: 'https://portal.nepalcanmove.com/api/v2',
    ncmOriginBranch: 'TINKUNE',
    ncmWebhookToken: '',
    public: {
      demo: false,
    },
  },

  pinia: {
    storesDirs: ['./app/stores/**'],
  },

  hooks: {
    'nitro:config'(nitroConfig) {
      nitroConfig.plugins = (nitroConfig.plugins || []).filter((plugin) => {
        const id =
          typeof plugin === 'string'
            ? plugin
            : String(
                (plugin as unknown as { src?: string } | undefined)?.src ??
                  plugin
              );
        return !id.includes('migrations.dev');
      });
    },
  },

  vite: {
    server: {
      hmr: {
        port: 24679,
      },
    },
  },

  nitro: {
    routeRules: {
      '/api/**': { cors: false },
    },
  },
});
