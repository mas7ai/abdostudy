// يشتغل وقت البناء في Cloudflare: ينسخ الملفات إلى dist ويولّد firebase-config.js من المتغيرات
const fs = require('fs'), path = require('path');
const need = ['FIREBASE_API_KEY','FIREBASE_AUTH_DOMAIN','FIREBASE_PROJECT_ID','FIREBASE_APP_ID'];
const missing = need.filter(k => !process.env[k]);
if (missing.length) { console.error('متغيرات ناقصة: ' + missing.join(', ')); process.exit(1); }

const cfg = {
  apiKey: process.env.FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN,
  projectId: process.env.FIREBASE_PROJECT_ID,
  appId: process.env.FIREBASE_APP_ID
};
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist');
for (const f of ['index.html','app.js','sanitize.js','sw.js','manifest.json','_headers','icon-192.png','icon-512.png'])
  fs.copyFileSync(f, path.join('dist', f));
fs.writeFileSync('dist/firebase-config.js', 'window.__FIREBASE_CONFIG__ = ' + JSON.stringify(cfg) + ';\n');
console.log('build ok');
