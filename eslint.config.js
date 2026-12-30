import js from '@eslint/js'; import globals from 'globals';
export default [
  { ignores: ['public/js/bundle.js', 'public/js/*-data.js', 'public/vendor/**', 'ios/**', 'out/**', 'store/**', '.wrangler/**', 'supabase/**'] },
  js.configs.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node, ...globals.serviceworker, T: 'writable', DB: 'writable' } }, rules: { 'no-empty': ['error', { allowEmptyCatch: true }], 'no-cond-assign': 'off', 'no-useless-assignment': 'off', 'no-sparse-arrays': 'off', 'no-irregular-whitespace': 'off', 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }] } },
];
