// Compila la web sin binarios nativos y deja el resultado en frontend/dist.
//
// Para Windows con Smart App Control (o App Control) activado, que bloquea los
// binarios sin firmar que usa Vite 8 (rolldown, lightningcss). En una carpeta
// aparte instala Vite 7 con Rollup y esbuild en WebAssembly y compila con él,
// sin tocar package.json ni node_modules del frontend.
//
// Lo usa instalar.bat; se ejecuta con el Node que descarga Maven:
//   backend\target\node\node\node.exe frontend\scripts\build-sin-nativos.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const frontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const work = join(frontend, '.build-sin-nativos');
const npmCli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');

if (!existsSync(npmCli)) {
  console.error(`No se encuentra npm junto a ${process.execPath}`);
  process.exit(1);
}

// esbuild-wasm arranca su servicio con el "node" del PATH: ponemos este Node
// primero para no usar otro instalado en el sistema (puede ser incompatible).
const env = { ...process.env };
const pathKey = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
env[pathKey] = dirname(process.execPath) + delimiter + (env[pathKey] ?? '');

function run(args, cwd) {
  const r = spawnSync(process.execPath, args, { cwd, env, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const pkg = JSON.parse(readFileSync(join(frontend, 'package.json'), 'utf8'));

mkdirSync(work, { recursive: true });
for (const entry of ['src', 'public', 'index.html', 'vite.config.ts']) {
  rmSync(join(work, entry), { recursive: true, force: true });
  cpSync(join(frontend, entry), join(work, entry), { recursive: true });
}

writeFileSync(
  join(work, 'package.json'),
  JSON.stringify(
    {
      name: 'build-sin-nativos',
      private: true,
      type: 'module',
      dependencies: pkg.dependencies,
      devDependencies: {
        vite: '^7.1.0',
        '@vitejs/plugin-react': '^5.0.0',
      },
      overrides: {
        esbuild: 'npm:esbuild-wasm@^0.25.0',
        rollup: 'npm:@rollup/wasm-node@^4.40.0',
      },
    },
    null,
    2,
  ),
);

console.log('Instalando dependencias (sin binarios nativos)...');
run([npmCli, 'install', '--no-audit', '--no-fund', '--loglevel=error'], work);

console.log('Compilando la web...');
run(
  [join(work, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--outDir', join(frontend, 'dist'), '--emptyOutDir'],
  work,
);
