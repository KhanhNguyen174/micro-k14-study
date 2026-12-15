// Explicit repairs for pack text that lost its math delimiters.
// The pack itself is never edited; these replacements apply at build time only.
// Each `find` must match exactly once, or the build fails (so a pack update cannot
// silently skip a fix). Mirror every entry in PROGRESS.md "Pack issues".
export const FIXES = [
  {
    file: 'STUDY_GUIDE.md', // line 54
    find: 'the right side becomes (tu$x$+(1-t)u$y$).',
    replace: 'the right side becomes $tu(x)+(1-t)u(y)$.',
    why: 'u(x), u(y) were turned into u$x$, u$y$; restore the concavity inequality right side',
  },
  {
    file: 'STUDY_GUIDE.md', // line 62, table row
    find: 'Positive income shares (a/(a+b),b/(a+b))',
    replace: 'Positive income shares $a/(a+b)$ and $b/(a+b)$',
    why: 'expenditure shares written without math delimiters',
  },
];
