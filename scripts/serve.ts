// Servidor estático mínimo (sem dependências). Módulos ES e fetch() não funcionam via file://.
// O TypeScript de src/ é compilado para build/ (npm run build); o navegador pede os .js de lá.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJETO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(PROJETO, 'src'); // HTML, CSS, fontes e pistas
const COMPILADO = path.join(PROJETO, 'build'); // .js gerados a partir dos .ts
const THREE = path.join(PROJETO, 'node_modules', 'three'); // servido em /vendor/three/ (build/ e examples/jsm/)
const PORTA = Number(process.env.PORT) || 8080;
const TIPOS: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.map': 'application/json', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
};

// Escolhe a pasta-raiz e o caminho dentro dela; nunca sai da raiz escolhida.
function localizar(url: string): string | null {
  let base = SITE;
  let relativo = url;
  if (url.startsWith('/vendor/three/')) {
    base = THREE;
    relativo = url.slice('/vendor/three/'.length);
  } else if (url.endsWith('.js') || url.endsWith('.js.map')) {
    base = COMPILADO;
  }
  const arquivo = path.join(base, relativo.endsWith('/') ? `${relativo}index.html` : relativo);
  return arquivo.startsWith(base + path.sep) ? arquivo : null;
}

http.createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  const arquivo = localizar(url);
  if (!arquivo) {
    res.writeHead(403);
    res.end('Proibido');
    return;
  }
  try {
    const conteudo = await readFile(arquivo);
    res.writeHead(200, { 'Content-Type': `${TIPOS[path.extname(arquivo)] ?? 'application/octet-stream'}; charset=utf-8` });
    res.end(conteudo);
  } catch {
    res.writeHead(404);
    res.end('Não encontrado');
  }
}).listen(PORTA, () => console.log(`VECTOR CIRCUIT em http://localhost:${PORTA}/  (laboratório: http://localhost:${PORTA}/lab.html)`));
