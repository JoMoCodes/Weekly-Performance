// Builds the two Node-side files of the app into dist/: the main process (dist/main/main.js)
// and the bridge to the screens (dist/preload/preload.js).
//
// They are bundled (with Vite) rather than compiled file by file, because the app's own
// packages (@weekly/core, @weekly/storage) are TypeScript source that Electron cannot load
// directly. Anything with native code or its own files stays outside the bundle and is loaded
// from node_modules at run time: electron, better-sqlite3 and electron-updater, and the PDF
// reader (pdfjs-dist, which loads its own worker file) and nodemailer.

import { builtinModules } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Google sign-in: the app's registration with Google is written into the built app from these two
// variables (repository secrets on GitHub, see docs/GOOGLE-SIGN-IN.md). Without them the app is
// built all the same, and only offers the app password.
const GOOGLE = ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET'];
const define = Object.fromEntries(
  GOOGLE.filter((name) => process.env[name]).map((name) => [
    `process.env.${name}`,
    JSON.stringify(process.env[name]),
  ]),
);

const OUTSIDE = ['electron', 'better-sqlite3', 'electron-updater', 'nodemailer'];
// pdfjs-dist is loaded by sub-path (pdfjs-dist/legacy/build/pdf.mjs), so it is matched by prefix.
const OUTSIDE_PATTERNS = [/^pdfjs-dist(\/|$)/];

async function bundle(entry, outName) {
  await build({
    root,
    configFile: false,
    logLevel: 'warn',
    publicDir: false,
    define,
    resolve: { conditions: ['node'] },
    ssr: { noExternal: [/^@weekly\//], external: [...OUTSIDE, 'pdfjs-dist'] },
    build: {
      ssr: resolve(root, entry),
      outDir: resolve(root, 'dist', outName),
      emptyOutDir: true,
      target: 'node22',
      minify: false,
      sourcemap: true,
      rollupOptions: {
        external: [...OUTSIDE, ...OUTSIDE_PATTERNS, /^node:/, ...builtinModules],
        output: { format: 'cjs', entryFileNames: `${outName}.js` },
      },
    },
  });
}

await bundle('src/main/main.ts', 'main');
await bundle('src/preload/preload.ts', 'preload');
console.log('Built the app code (dist/main, dist/preload).');
console.log(`Google sign-in: ${googleSignIn()}.`);

/** What the build log says about the two values. It never prints either of them. */
function googleSignIn() {
  const [id, secret] = GOOGLE.map((name) => (process.env[name] ?? '').trim());
  if (!id && !secret) return 'not included (no client ID)';
  // The app hides the button for an ID that is not one (src/main/mail/googleAuth.ts).
  if (!id.endsWith('.apps.googleusercontent.com')) {
    return 'NOT INCLUDED, because GOOGLE_OAUTH_CLIENT_ID is not a Google client ID';
  }
  if (!secret) return 'included, but GOOGLE_OAUTH_CLIENT_SECRET is missing';
  if (secret === id) return 'included, but the client ID was given as the secret too';
  return 'included';
}
