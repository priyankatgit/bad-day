import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { build, defineConfig, type Plugin } from 'vite';

/** Writes down every finished file with its size and fingerprint. The version changes exactly when a file does. */
const release = (): Plugin => ({
  name: 'release', apply: 'build',
  async closeBundle() {
    // The offline worker has to be one plain file, so it is built by itself.
    await build({ configFile: false, logLevel: 'warn', build: { emptyOutDir: false, copyPublicDir: false, rolldownOptions: { input: 'src/pwa/sw.ts', output: { entryFileNames: 'sw.js', format: 'iife' } } } });
    const root = 'dist', print = (b: Buffer | string) => createHash('sha256').update(b).digest('hex').slice(0, 16), page = join(root, 'index.html');
    const names = (readdirSync(root, { recursive: true, withFileTypes: true })).filter(f => f.isFile()).map(f => relative(root, join(f.parentPath, f.name)).replaceAll('\\', '/')).filter(n => n !== 'sw.js' && n !== 'version.json').sort();
    const html = readFileSync(page, 'utf8'), { version: number, news } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string; news?: string }, version = `${number}-${print(names.map(n => n + print(readFileSync(join(root, n)))).join()).slice(0, 8)}`;
    if (!html.includes('content="dev"')) throw new Error('index.html has no place for the version'); writeFileSync(page, html.replace('content="dev"', `content="${version}"`));
    // The two large icons are only for the phone's own installer, which fetches them itself. The picture is for those who share the address.
    const files = names.filter(n => !/^(icons\/(512|round)\.png|share\.jpg)$/.test(n)).map(n => { const b = readFileSync(join(root, n)); return { url: n === 'index.html' ? './' : n, size: b.length, hash: print(b) }; });
    writeFileSync(join(root, 'version.json'), JSON.stringify({ version, news, files })); console.log(`version ${version}: ${files.length} files, ${(files.reduce((n, f) => n + f.size, 0) / 1e6).toFixed(2)} MB`);
  },
});

export default defineConfig({
  base: './',
  plugins: [release()],
});
