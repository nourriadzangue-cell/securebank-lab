import type { IncomingMessage, ServerResponse } from 'node:http';
import { afterEach, expect, it, vi } from 'vitest';
import handler from '../backend/src/vercel-handler';

afterEach(()=>vi.unstubAllEnvs());
it('finishes an unconfigured preview request without loading Express or a database',async()=>{
  vi.stubEnv('VERCEL_ENV','preview');
  vi.stubEnv('SECUREBANK_ENABLE_PREVIEW_API',undefined);
  vi.stubEnv('DATABASE_URL',undefined);
  vi.stubEnv('SESSION_SECRET',undefined);
  const writeHead=vi.fn(), end=vi.fn();
  await handler({} as IncomingMessage,{writeHead,end} as unknown as ServerResponse);
  expect(writeHead).toHaveBeenCalledWith(503,expect.objectContaining({'Cache-Control':'no-store'}));
  expect(end).toHaveBeenCalledOnce();
});
