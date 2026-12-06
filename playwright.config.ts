import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests',testMatch:'user-flow.spec.ts',use:{baseURL:'http://127.0.0.1:5174'},webServer:{command:`"${process.execPath}" node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5174 --mode test`,url:'http://127.0.0.1:5174',reuseExistingServer:true}});
