// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');
const a11y = require('eslint-plugin-react-native-a11y');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'dist-demo/*', '.expo/*', 'scripts/*'],
  },
  {
    // Accessibility rules for React Native props (roles, states, labels).
    files: ['src/**/*.tsx'],
    plugins: { 'react-native-a11y': a11y },
    rules: {
      ...a11y.configs.all.rules,
      // Hints are optional extra context (Apple HIG); labels are what must be present.
      'react-native-a11y/has-accessibility-hint': 'off',
    },
  },
  {
    // The domain is pure TypeScript: no React, React Native, Expo or app layers.
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-*', 'react-native', 'react-native-*', 'expo', 'expo-*', '@expo/*'],
              message: 'src/domain stays framework-free.',
            },
            {
              group: ['@/store/*', '@/ui/*', '@/features/*', '@/services/*', '@/app/*', '@/strings/*'],
              message: 'src/domain depends on nothing above it.',
            },
          ],
        },
      ],
    },
  },
  {
    // Copy lives in src/strings/ko.ts. Flags Hangul string literals and JSX text elsewhere.
    files: ['src/app/**/*.tsx', 'src/features/**/*.tsx', 'src/ui/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'Literal[value=/[\\uAC00-\\uD7A3]/]', message: 'Put Korean copy in src/strings/ko.ts.' },
        { selector: 'TemplateElement[value.raw=/[\\uAC00-\\uD7A3]/]', message: 'Put Korean copy in src/strings/ko.ts.' },
        { selector: 'JSXText[value=/[\\uAC00-\\uD7A3]/]', message: 'Put Korean copy in src/strings/ko.ts.' },
      ],
    },
  },
  prettierConfig,
]);
