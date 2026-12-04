import 'dotenv/config';
import express from 'express';
import dns from 'node:dns/promises';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] >= 172 && parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    return (
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80')
    );
  }
  return true;
}

async function validateExternalHttpsUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS endpoints are allowed');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.local')) {
    throw new Error('Localhost targets are blocked');
  }
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error('Private IP targets are blocked');
  } else {
    const resolved = await dns.lookup(hostname, { all: true });
    if (resolved.length === 0 || resolved.some((r) => isPrivateIp(r.address))) {
      throw new Error('Resolved private IP target is blocked');
    }
  }
  return parsed;
}

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const PORT = isProd ? Number(process.env.PORT) || 3000 : 3000;

  app.use(express.json({ limit: '10mb' }));

  // SSRF-protected SMS Gateway Webhook Proxy
  app.post('/api/gateway/send', async (req, res) => {
    try {
      const { endpointUrl, method = 'POST', authHeaderName, authHeaderValue, payload } = req.body || {};
      if (typeof endpointUrl !== 'string' || !endpointUrl.trim()) {
        res.status(400).json({ error: 'Invalid endpointUrl' });
        return;
      }

      const targetUrl = await validateExternalHttpsUrl(endpointUrl.trim());
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      if (
        typeof authHeaderName === 'string' &&
        authHeaderName.trim() &&
        typeof authHeaderValue === 'string' &&
        authHeaderValue.trim()
      ) {
        headers[authHeaderName.trim()] = authHeaderValue.trim();
      }

      const httpMethod = method === 'GET' ? 'GET' : 'POST';
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      let response: Response;
      if (httpMethod === 'GET') {
        const urlWithQuery = new URL(targetUrl.toString());
        if (payload && typeof payload === 'object') {
          for (const [k, v] of Object.entries(payload)) {
            urlWithQuery.searchParams.set(k, String(v ?? ''));
          }
        }
        response = await fetch(urlWithQuery.toString(), {
          method: 'GET',
          headers,
          signal: controller.signal,
        });
      } else {
        response = await fetch(targetUrl.toString(), {
          method: 'POST',
          headers,
          body: JSON.stringify(payload ?? {}),
          signal: controller.signal,
        });
      }

      clearTimeout(timeout);
      const text = await response.text();
      res.status(response.ok ? 200 : 502).json({
        ok: response.ok,
        status: response.status,
        body: text.slice(0, 500),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gateway request failed';
      res.status(400).json({ ok: false, error: msg });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = 'true';
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
