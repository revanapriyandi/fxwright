import eslint from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const count = (max) => ['error', { max, skipBlankLines: true, skipComments: true }];

export default tseslint.config(
  {
    // components/ui and hooks come from shadcn/ui and are kept close to the original.
    ignores: ['node_modules/', 'public/', 'src/components/ui/', 'src/hooks/'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['src/**/*.{ts,tsx}'],
    ...jsxA11y.flatConfigs.strict,
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // One file, one job. When a limit is reached, split; do not raise it.
      'max-lines': count(180),
      'max-lines-per-function': count(80),
      'max-params': ['error', 4],
      complexity: ['error', 12],
      eqeqeq: 'error',
      // The text of a label may sit a few elements deep.
      'jsx-a11y/label-has-associated-control': ['error', { assert: 'either', depth: 4 }],
      // Features may use the shared layers, but never each other.
      'no-restricted-imports': ['error', { patterns: ['../*/*', '../../*'] }],
    },
  },
  {
    // Shared layers know nothing about the features built from them.
    files: ['src/{api,components,lib}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['@/features/*', '@/app/*', '../../*'] },
      ],
    },
  },
);
