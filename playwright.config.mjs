import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/browser',
 testMatch:'**/*.spec.mjs',
 workers:1,
 timeout:45000,
 fullyParallel:false,
 forbidOnly:!!process.env.CI,
 reporter:'list',
 use:{baseURL:'http://127.0.0.1:4179/MnemoFlux/',headless:true,trace:'retain-on-failure'},
 projects:[{name:'chromium',use:{...devices['Desktop Chrome']}},{name:'mobile-chromium',use:{...devices['Pixel 5']}}],
 webServer:{command:'node scripts/serve-dist.mjs',url:'http://127.0.0.1:4179/MnemoFlux/',reuseExistingServer:false,timeout:15000}
});
