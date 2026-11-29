// Servidor estático mínimo (sem dependências). Módulos ES e fetch() não funcionam via file://.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTA = Number(process.env.PORT) || 8080;
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

http.createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (url === '/') {
    res.writeHead(302, { Location: '/web/' });
    return res.end();
  }
  let arquivo = path.join(RAIZ, url);
  if (!arquivo.startsWith(RAIZ + path.sep)) {
    res.writeHead(403);
    return res.end('Proibido');
  }
  if (url.endsWith('/')) arquivo = path.join(arquivo, 'index.html');
  try {
    const conteudo = await readFile(arquivo);
    res.writeHead(200, { 'Content-Type': (TIPOS[path.extname(arquivo)] ?? 'application/octet-stream') + '; charset=utf-8' });
    res.end(conteudo);
  } catch {
    res.writeHead(404);
    res.end('Não encontrado');
  }
}).listen(PORTA, () => console.log(`VECTOR CIRCUIT em http://localhost:${PORTA}/web/  (laboratório: /web/lab.html)`));
