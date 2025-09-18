export default {
  preset: 'ts-jest/presets/default-esm',
  testEnvironment: 'jsdom',
  moduleNameMapper: {
    // Handle CSS imports (if you use CSS in your components)
    "\\.(css|less|scss|sass)$": "identity-obj-proxy",
    '^(\\.{1,2}/.*)\\.js$': '$1'
  },
  transform: {
    "^.+\\.(ts|tsx)$": [
      'ts-jest',
      {
        tsconfig: {
          jsx: "react-jsx"
        },
        useESM: true,
      },
    ]
  },
  testMatch: [
    "**/tests/unit/**/*.test.(ts|tsx)"
  ],
  setupFilesAfterEnv: ['./tests/mocks/setup.ts'],
  extensionsToTreatAsEsm: ['.ts', '.tsx']
};