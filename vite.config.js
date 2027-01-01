import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { build } from 'esbuild';

// The code each address needs, so the browser can fetch it right away
const CODE_FOR = {
  marketplace: ['Marketplace'], coaches: ['Coaches'], requests: ['Requests'], feed: ['Feed'], listing: ['ListingDetail'],
  coach: ['CoachProfile'], resources: ['SportPage'], bundle: ['BundleDetail'], seller: ['SellerDashboard'],
  dashboard: ['Dashboard'], purchases: ['Purchases'], messages: ['Messages'], settings: ['AccountSettings'],
  'checkout-success': ['CheckoutSuccess'], 'find-order': ['FindOrder'], terms: ['Terms'], privacy: ['Privacy'],
  refunds: ['Refunds'], saved: ['Saved'], admin: ['Admin'], 'reset-password': ['ResetPassword'], auth: [], welcome: ['Welcome'],
  original: ['Founding'], about: ['About'],
};

// Puts a small script at the top of the page that starts the page's code and
// its database request together, before the main code has arrived.
function earlyStart() {
  let config;
  return {
    name: 'early-start',
    configResolved(resolved) { config = resolved; },
    transformIndexHtml: {
      order: 'post',
      async handler(html, { bundle }) {
        const { outputFiles } = await build({
          entryPoints: ['src/early.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020',
          define: {
            __SUPABASE_URL__: JSON.stringify(config.env.VITE_SUPABASE_URL),
            __SUPABASE_KEY__: JSON.stringify(config.env.VITE_SUPABASE_ANON_KEY),
            __OWN_PAGES__: JSON.stringify(Object.keys(CODE_FOR)),
          },
        });
        let script = outputFiles[0].text;
        if (bundle) {
          const chunks = Object.values(bundle).filter(c => c.type === 'chunk');
          const entry = chunks.find(c => c.isEntry);
          const skip = new Set([entry.fileName, ...entry.imports]);
          const filesFor = page => {
            const files = new Set();
            const add = name => { if (!skip.has(name) && !files.has(name)) { files.add(name); bundle[name]?.imports?.forEach(add); } };
            const chunk = chunks.find(c => c.facadeModuleId?.endsWith(`/src/pages/${page}.jsx`));
            if (chunk) add(chunk.fileName);
            return [...files];
          };
          const list = [...new Set(chunks.map(c => c.fileName))];
          const map = {};
          for (const [name, pages] of Object.entries({ ...CODE_FOR, '*': ['HandlePage', 'CoachProfile'] })) {
            map[name] = [...new Set(pages.flatMap(filesFor))].map(f => list.indexOf(f));
          }
          script += `(function(f,m){var s=location.pathname.split("/")[1];(m[s]||(s&&m["*"])||[]).forEach(function(i){var l=document.createElement("link");l.rel="modulepreload";l.href="/"+f[i];document.head.appendChild(l)})})(${JSON.stringify(list)},${JSON.stringify(map)});`;
        }
        return html.replace(/(<meta charset[^>]*>)/i, (tag) => `${tag}\n    <script>${script.replace(/<\//g, '<\\/')}</script>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), earlyStart()],
  build: {
    rollupOptions: {
      output: {
        // Libraries rarely change, so they stay in people's browsers when
        // only the site's own code is updated
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run|react-helmet-async)\//.test(id)) return 'react';
          if (/node_modules\/@supabase\//.test(id)) return 'supabase';
        },
      },
    },
  },
});
