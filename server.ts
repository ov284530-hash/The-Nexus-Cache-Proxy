import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CacheEntry {
  data: any;
  contentType: string;
  expiresAt: number;
  timestamp: number;
  url: string;
  hits: number;
}

const cache = new Map<string, CacheEntry>();
let totalHits = 0;
let totalMisses = 0;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // --- API Routes ---

  // Dashboard Stats
  app.get('/api/stats', (req, res) => {
    res.json({
      totalHits,
      totalMisses,
      cacheSize: cache.size,
      entries: Array.from(cache.entries()).map(([key, value]) => ({
        key,
        url: value.url,
        hits: value.hits,
        expiresAt: value.expiresAt,
        timestamp: value.timestamp,
        age: Date.now() - value.timestamp
      }))
    });
  });

  // Clear specific or all cache
  app.delete('/api/cache', (req, res) => {
    const { key } = req.query;
    if (key && typeof key === 'string') {
      cache.delete(key);
      res.json({ success: true, message: `Deleted ${key}` });
    } else {
      cache.clear();
      res.json({ success: true, message: 'Cache cleared' });
    }
  });

  // Mock slow API for testing
  app.get('/api/mock-slow', async (req, res) => {
    const delay = parseInt(req.query.delay as string) || 2000;
    await new Promise(resolve => setTimeout(resolve, delay));
    res.json({
      message: "This was a slow response",
      timestamp: new Date().toISOString(),
      random: Math.random()
    });
  });

  // Main Proxy Caching Endpoint
  app.get('/proxy', async (req, res) => {
    const targetUrl = req.query.url as string;
    const ttl = parseInt(req.query.ttl as string) || 60; // Default 60s

    if (!targetUrl) {
      return res.status(400).json({ error: "No URL provided" });
    }

    const now = Date.now();
    const cached = cache.get(targetUrl);

    if (cached && cached.expiresAt > now) {
      cached.hits++;
      totalHits++;
      console.log(`[CACHE HIT] ${targetUrl}`);
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Content-Type', cached.contentType);
      return res.send(cached.data);
    }

    // Cache Miss or Expired
    totalMisses++;
    console.log(`[CACHE MISS] ${targetUrl}`);

    try {
      const response = await fetch(targetUrl);
      
      if (!response.ok) {
        throw new Error(`Target returned ${response.status}`);
      }

      const contentType = response.headers.get('Content-Type') || 'text/plain';
      const data = await response.text(); // Get as text, we'll try parsing if needed or just store raw

      // Update Cache
      cache.set(targetUrl, {
        data,
        contentType,
        expiresAt: now + (ttl * 1000),
        timestamp: now,
        url: targetUrl,
        hits: 0
      });

      res.setHeader('X-Cache', 'MISS');
      res.setHeader('Content-Type', contentType);
      res.send(data);
    } catch (error: any) {
      console.error(`[PROXY ERROR] ${error.message}`);
      res.status(502).json({ error: "Failed to fetch target URL", details: error.message });
    }
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
