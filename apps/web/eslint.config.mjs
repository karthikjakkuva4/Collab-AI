// apps/web/eslint.config.mjs
import next from '@next/eslint-plugin-next'

export default [
  {
    plugins: {
      '@next/next': next,
    },
    rules: {
      ...next.configs.recommended.rules,
    },
  },
]
