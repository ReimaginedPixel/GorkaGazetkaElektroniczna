import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

// Opakowanie na electron-vite dla `npm run dev` / `npm run preview`.
// Niektóre terminale i IDE (np. VS Code uruchamiany z rozszerzeń, inne
// aplikacje na Electronie) zostawiają w środowisku ELECTRON_RUN_AS_NODE=1.
// Wtedy Electron startuje jako zwykły Node, bez okna, i `require('electron')`
// w main zwraca ścieżkę zamiast API. Usuwamy tę zmienną przed startem.
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const [,, command = 'dev'] = process.argv;
const evBin = path.join(root, 'node_modules', '.bin', 'electron-vite');

const ps = spawn(evBin, [command], {
  cwd: root,
  env,
  stdio: 'inherit',
  shell: true,
});

ps.on('close', (code) => process.exit(code ?? 0));
