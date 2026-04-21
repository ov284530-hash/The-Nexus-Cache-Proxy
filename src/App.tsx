import { useState, useEffect, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Zap, 
  Trash2, 
  Globe, 
  Clock, 
  Activity, 
  RefreshCw, 
  Search,
  ExternalLink,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

interface CacheEntry {
  key: string;
  url: string;
  hits: number;
  expiresAt: number;
  timestamp: number;
  age: number;
}

interface Stats {
  totalHits: number;
  totalMisses: number;
  cacheSize: number;
  entries: CacheEntry[];
}

export default function App() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [testUrl, setTestUrl] = useState('');
  const [ttl, setTtl] = useState('60');
  const [isLoading, setIsLoading] = useState(false);
  const [lastResult, setLastResult] = useState<{ type: 'HIT' | 'MISS', data: any } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/stats');
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error('Failed to fetch stats', err);
    }
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleProxyTest = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setLastResult(null);

    const url = testUrl.trim() || `${window.location.origin}/api/mock-slow`;
    
    try {
      const startTime = performance.now();
      const res = await fetch(`/proxy?url=${encodeURIComponent(url)}&ttl=${ttl}`);
      const endTime = performance.now();
      
      const cacheHeader = res.headers.get('X-Cache') as 'HIT' | 'MISS';
      const contentType = res.headers.get('Content-Type');
      let data;
      
      if (contentType?.includes('application/json')) {
        data = await res.json();
      } else {
        data = await res.text();
      }

      setLastResult({ type: cacheHeader, data });
      fetchStats();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const clearCache = async (key?: string) => {
    try {
      await fetch(`/api/cache${key ? `?key=${encodeURIComponent(key)}` : ''}`, { method: 'DELETE' });
      fetchStats();
    } catch (err) {
      console.error('Failed to clear cache', err);
    }
  };

  const hitRate = stats ? (stats.totalHits / (stats.totalHits + stats.totalMisses || 1)) * 100 : 0;

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-[#1A1A1A] font-sans selection:bg-[#EEDDCC]">
      {/* Header */}
      <header className="border-b border-[#E5E5E5] px-6 py-4 flex justify-between items-center bg-white sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[#1A1A1A] rounded-lg">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">NEXUS PROXY</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] font-medium text-[#888]">API Response Cache</p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase font-bold text-[#888] tracking-wider">Status</span>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
              <span className="text-sm font-mono font-medium tracking-tight">ACTIVE</span>
            </div>
          </div>
          <button 
            onClick={() => clearCache()}
            className="p-2 hover:bg-red-50 text-red-500 rounded-full transition-colors group"
            title="Flush All Cache"
          >
            <Trash2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 mt-4">
        {/* Left Column: Controls & Stats */}
        <div className="lg:col-span-4 space-y-8">
          {/* Stats Cards */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-[#E5E5E5] shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] uppercase font-bold tracking-widest text-[#888]">Hit Rate</span>
                <Activity className="w-4 h-4 text-blue-500" />
              </div>
              <p className="text-3xl font-light tracking-tight">{hitRate.toFixed(1)}%</p>
              <div className="w-full bg-blue-50 h-1 mt-4 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${hitRate}%` }}
                  className="bg-blue-500 h-full"
                />
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-[#E5E5E5] shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] uppercase font-bold tracking-widest text-[#888]">Total Hits</span>
                <CheckCircle2 className="w-4 h-4 text-green-500" />
              </div>
              <p className="text-3xl font-light tracking-tight">{stats?.totalHits || 0}</p>
              <p className="text-[10px] text-[#888] mt-2 font-medium italic">vs {stats?.totalMisses || 0} misses</p>
            </div>
          </div>

          {/* Proxy Tester */}
          <section className="bg-[#1A1A1A] p-6 rounded-3xl text-white shadow-xl overflow-hidden relative">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <RefreshCw className="w-32 h-32 rotate-12" />
            </div>
            
            <h2 className="text-xl font-medium mb-6 flex items-center gap-2 relative z-10">
              <Search className="w-5 h-5" />
              Proxy Tester
            </h2>
            
            <form onSubmit={handleProxyTest} className="space-y-4 relative z-10">
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold tracking-widest text-white/50">Target URL</label>
                <input 
                  type="text" 
                  value={testUrl}
                  onChange={(e) => setTestUrl(e.target.value)}
                  placeholder="Leave empty for mock slow API"
                  className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 placeholder:text-white/30 focus:outline-none focus:border-white/50 transition-colors font-mono text-xs"
                />
              </div>
              
              <div className="flex gap-4">
                <div className="flex-1 space-y-1">
                  <label className="text-[10px] uppercase font-bold tracking-widest text-white/50">TTL (Seconds)</label>
                  <input 
                    type="number" 
                    value={ttl}
                    onChange={(e) => setTtl(e.target.value)}
                    className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 focus:outline-none focus:border-white/50 transition-colors font-mono text-xs"
                  />
                </div>
                <div className="flex items-end">
                  <button 
                    disabled={isLoading}
                    className="bg-white text-black px-6 py-3 rounded-xl font-bold uppercase tracking-widest text-[10px] hover:bg-[#EEE] transition-colors disabled:opacity-50 disabled:cursor-not-allowed h-[46px]"
                  >
                    {isLoading ? 'Fetching...' : 'Proxy Fetch'}
                  </button>
                </div>
              </div>
            </form>

            <AnimatePresence>
              {lastResult && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-6 p-4 rounded-2xl bg-white/5 border border-white/10"
                >
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-white/50">Last Result</span>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold tracking-widest ${lastResult.type === 'HIT' ? 'bg-green-500 text-white' : 'bg-orange-500 text-white'}`}>
                      {lastResult.type}
                    </span>
                  </div>
                  <pre className="text-[10px] font-mono text-white/80 overflow-x-auto max-h-40 whitespace-pre-wrap">
                    {JSON.stringify(lastResult.data, null, 2)}
                  </pre>
                </motion.div>
              )}
            </AnimatePresence>

            {error && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-4 p-4 rounded-xl bg-red-500/20 border border-red-500/50 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 text-red-500" />
                <span className="text-xs text-red-200">{error}</span>
              </motion.div>
            )}
          </section>
        </div>

        {/* Right Column: Cache Inventory */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="bg-white rounded-3xl border border-[#E5E5E5] shadow-sm flex flex-col h-full overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5E5E5] flex justify-between items-center bg-[#F9F9F9]">
              <h3 className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#888]" />
                Active Inventory
              </h3>
              <span className="text-[10px] font-bold bg-[#1A1A1A] text-white px-2 py-1 rounded">
                {stats?.cacheSize || 0} ITEMS
              </span>
            </div>
            
            <div className="flex-1 overflow-auto max-h-[600px] divide-y divide-[#F0F0F0]">
              <AnimatePresence mode="popLayout">
                {stats?.entries.length === 0 ? (
                  <div className="p-12 flex flex-col items-center justify-center text-center text-[#AAA]">
                    <Clock className="w-12 h-12 mb-4 opacity-20" />
                    <p className="text-sm font-medium italic">Empty Cache</p>
                    <p className="text-xs mt-1">Run a proxy fetch to populate the inventory</p>
                  </div>
                ) : (
                  stats?.entries.sort((a,b) => b.timestamp - a.timestamp).map((entry) => (
                    <motion.div 
                      key={entry.key}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="p-6 hover:bg-[#FAFAFA] transition-colors group relative"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex-1 min-w-0 pr-12">
                          <p className="text-xs font-mono font-medium text-blue-600 truncate flex items-center gap-1">
                            {entry.url}
                            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </p>
                          <div className="flex items-center gap-4 mt-2">
                            <span className="flex items-center gap-1 text-[10px] text-[#888] font-bold uppercase tracking-widest bg-[#F0F0F0] px-2 py-0.5 rounded">
                              <RefreshCw className="w-3 h-3" />
                              {entry.hits} Hits
                            </span>
                            <span className="flex items-center gap-1 text-[10px] text-[#888] font-bold uppercase tracking-widest">
                              <Clock className="w-3 h-3" />
                              Cached {Math.round(entry.age / 1000)}s ago
                            </span>
                          </div>
                        </div>
                        <button 
                          onClick={() => clearCache(entry.key)}
                          className="opacity-0 group-hover:opacity-100 p-2 hover:bg-red-50 text-red-500 rounded-lg transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Progress bar to expiration */}
                      <div className="w-full bg-[#F0F0F0] h-1.5 rounded-full overflow-hidden">
                        <motion.div 
                          initial={false}
                          animate={{ 
                            width: `${Math.max(0, 100 - ((Date.now() - entry.timestamp) / (entry.expiresAt - entry.timestamp)) * 100)}%` 
                          }}
                          className="bg-green-500 h-full"
                        />
                      </div>
                      <div className="flex justify-between mt-1 pt-1 opacity-40">
                        <span className="text-[8px] font-bold uppercase">Fresh</span>
                        <span className="text-[8px] font-bold uppercase">Expired</span>
                      </div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-7xl mx-auto p-6 mt-12 pb-24 border-t border-[#E5E5E5]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 text-[#888]">
          <div className="space-y-4">
            <h4 className="text-[10px] uppercase font-bold tracking-widest text-[#1A1A1A]">Engine Architecture</h4>
            <p className="text-xs leading-relaxed italic font-serif opacity-80">
              Nexus utilizes a high-concurrency Node.js event loop with an in-memory Map structure for O(1) retrieval speeds. 
              Designed for extreme edge latency reduction.
            </p>
          </div>
          <div className="space-y-4">
            <h4 className="text-[10px] uppercase font-bold tracking-widest text-[#1A1A1A]">Invalidation Strategy</h4>
            <p className="text-xs leading-relaxed italic font-serif opacity-80">
              Time-based TTL TTL triggers automatic eviction. Manual purge supports both granular key deletion and global cluster flushes.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#F0F0F0] rounded-xl p-4 flex flex-col items-center justify-center border border-[#E5E5E5]">
              <span className="text-[10px] font-bold uppercase tracking-widest mb-1">Latency</span>
              <span className="text-xl font-light tracking-tight">&lt;1ms</span>
              <span className="text-[8px] font-bold uppercase opacity-40">Cached</span>
            </div>
            <div className="bg-[#F0F0F0] rounded-xl p-4 flex flex-col items-center justify-center border border-[#E5E5E5]">
              <span className="text-[10px] font-bold uppercase tracking-widest mb-1">Storage</span>
              <span className="text-xl font-light tracking-tight">RAM</span>
              <span className="text-[8px] font-bold uppercase opacity-40">Volatile</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

