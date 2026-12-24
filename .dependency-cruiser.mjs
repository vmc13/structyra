/** Enforces the package directions documented in docs/architecture/ARCHITECTURE.md. */
export default {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'core-is-independent',
      severity: 'error',
      from: { path: '^packages/core/src', pathNot: '\\.test\\.ts$' },
      to: { pathNot: '^packages/core/src' },
    },
    {
      name: 'git-integration-uses-only-core',
      severity: 'error',
      from: { path: '^packages/git-integration/' },
      to: { path: '^packages/', pathNot: '^packages/(git-integration|core)/' },
    },
    {
      name: 'engines-use-only-core',
      severity: 'error',
      from: { path: '^packages/(graph|city|simulation|game)-engine/src', pathNot: '\\.test\\.ts$' },
      to: { pathNot: '^packages/(core|(graph|city|simulation|game)-engine)/' },
    },
    {
      name: 'database-uses-only-core-and-contracts',
      severity: 'error',
      from: { path: '^packages/database/' },
      to: { path: '^packages/', pathNot: '^packages/(database|core|contracts)/' },
    },
    {
      name: 'contracts-and-analyzer-use-only-core',
      severity: 'error',
      from: { path: '^packages/(contracts|analyzer)/' },
      to: { path: '^packages/', pathNot: '^packages/(contracts|analyzer|core)/' },
    },
    {
      name: 'web-stays-out-of-the-analysis',
      severity: 'error',
      // The public site has no server, so one folder analyses in the browser (ADR 0016).
      from: { path: '^apps/web/', pathNot: '^apps/web/src/browser-analysis/' },
      to: { path: '^(packages/(git-integration|analyzer|database)|apps/(worker|api))/' },
    },
    {
      name: 'packages-do-not-import-apps',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^apps/' },
    },
    {
      name: 'no-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '/(dist|\\.turbo)/' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'types', 'default'],
    },
  },
};
