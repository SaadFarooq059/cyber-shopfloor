import base from './playwright.config';
// Runs the e2e tests against the live Vercel deployment (no local server).
export default { ...base, webServer: undefined, use: { ...base.use, baseURL: process.env.LIVE_URL ?? 'https://cyber-shopfloor.vercel.app' } };
