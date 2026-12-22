import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  timeout: 60000,
  retries: 0,
  use: { baseURL: 'http://127.0.0.1:5173' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } }
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
    url: 'http://127.0.0.1:5173',
    env: {
      VITE_API_URL: 'http://127.0.0.1:5000/api',
      VITE_FIREBASE_API_KEY: 'fake-api-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'demo-agrismart.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'demo-agrismart',
      VITE_FIREBASE_APP_ID: 'fake-app-id',
      VITE_FIREBASE_EMULATORS: 'true'
    },
    reuseExistingServer: false
  }
});
