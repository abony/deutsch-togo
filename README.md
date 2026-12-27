# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## telc B1/B2 workspace

The telc workspace reads vocabulary, templates, timings, scoring thresholds, and offline sample tests from `src/data/telc-b1-starter.json` and `src/data/telc-b2-starter.json`. SRS schedules are stored per user and level; tagged words and paragraphs are unified per user across both levels in browser local storage.

AI paragraph practice calls the existing `ai-tutor` function with mode `lesen-story` and a list of six words; AI practice-test generation uses mode `mini-test` with the selected level's vocabulary. The Edge Function implementation is not included in this repository, so deployment-side support and response quality cannot be verified here. Errors or unusable responses are shown rather than replaced with generated placeholder content.
