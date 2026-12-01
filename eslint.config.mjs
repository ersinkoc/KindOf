import { oxogConfig } from './eslint.base.mjs';

export default [
  ...oxogConfig({ browser: true }),
  {
    files: ['src/**/*.ts'],
    rules: {
      // Repo policy kept from 1.x
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // 1.x policy, kept: a type-detection library inspects arbitrary values by duck
      // typing (`(value as any).then`), its public guard types take `any`, and it captures
      // intrinsics (Object.prototype.toString, ...) to call them with .call(). Retyping
      // ~250 sites is separate work; every other recommended-type-checked rule applies.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/unbound-method': 'off',
    },
  },
];
