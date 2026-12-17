import type { IncomingMessage, ServerResponse } from 'node:http';
import { previewApiAllowed } from './security-policy.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!previewApiAllowed(process.env.VERCEL_ENV, process.env.SECUREBANK_ENABLE_PREVIEW_API)) {
    res.writeHead(503, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(JSON.stringify({error:'API désactivée pour cet aperçu.'}));
    return;
  }
  const { default: app } = await import('./server.js');
  app(req,res);
}
