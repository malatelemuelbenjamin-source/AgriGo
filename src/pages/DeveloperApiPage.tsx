import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Play,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';

interface ApiEndpointDoc {
  id: string;
  method: 'GET';
  path: string;
  sampleUrl: string;
  title: string;
  desc: string;
  params?: string;
}

const ENDPOINTS: ApiEndpointDoc[] = [
  {
    id: 'overview',
    method: 'GET',
    path: '/api/public/v1/overview',
    sampleUrl: '/api/public/v1/overview',
    title: 'Ecosystem Overview',
    desc: 'Returns live counts of active listings, ready-now produce, registered/verified farmers, cooperatives, and active municipalities.',
  },
  {
    id: 'prices',
    method: 'GET',
    path: '/api/public/v1/prices',
    sampleUrl: '/api/public/v1/prices',
    title: 'Live Market Prices',
    desc: 'Computes real-time low, average, and high farm-gate PHP prices grouped by produce, category, and unit from active listings.',
    params: 'category, municipality, harvestStatus, q',
  },
  {
    id: 'products',
    method: 'GET',
    path: '/api/public/v1/products',
    sampleUrl: '/api/public/v1/products?limit=10',
    title: 'Marketplace Listings',
    desc: 'Lists public active and sold-out produce with harvest status, farm name, pricing, and municipality.',
    params: 'category, municipality, harvestStatus, q, limit',
  },
  {
    id: 'farms',
    method: 'GET',
    path: '/api/public/v1/farms',
    sampleUrl: '/api/public/v1/farms?limit=10',
    title: 'Public Farms Directory',
    desc: 'Returns non-PII profiles of registered farmers, sellers, and cooperatives including primary crops and farming methods.',
    params: 'municipality, verified=true, limit',
  },
  {
    id: 'trace',
    method: 'GET',
    path: '/api/public/v1/trace/:productId',
    sampleUrl: '/api/public/v1/trace/REPLACE_PRODUCT_ID',
    title: 'Product Origin & Traceability',
    desc: 'Returns the verified farm-to-table origin record, farming methods, harvest readiness, and fulfillment details for an active product.',
    params: 'productId (path parameter)',
  },
];

export const DeveloperApiPage: React.FC<{ onNavigate: (path: string) => void }> = ({
  onNavigate,
}) => {
  const [selectedId, setSelectedId] = useState<string>('overview');
  const [running, setRunning] = useState(false);
  const [responseText, setResponseText] = useState<string>('');
  const [responseMeta, setResponseMeta] = useState<{ status: number; ms: number; url: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selected = ENDPOINTS.find((e) => e.id === selectedId) || ENDPOINTS[0];
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const runLiveRequest = async (ep: ApiEndpointDoc) => {
    setSelectedId(ep.id);
    setRunning(true);
    setResponseMeta(null);
    setResponseText('');
    const t0 = performance.now();
    try {
      let targetUrl = ep.sampleUrl;
      if (ep.id === 'trace') {
        const listRes = await fetch('/api/public/v1/products?limit=1');
        const listData = (await listRes.json()) as { products?: { id: string }[] };
        const firstId = listData.products?.[0]?.id;
        targetUrl = firstId ? `/api/public/v1/trace/${firstId}` : '/api/public/v1/trace/example_id';
      }
      const res = await fetch(targetUrl);
      const ms = Math.round(performance.now() - t0);
      const json = await res.json();
      setResponseMeta({ status: res.status, ms, url: targetUrl });
      setResponseText(JSON.stringify(json, null, 2));
    } catch (err) {
      setResponseMeta({ status: 0, ms: Math.round(performance.now() - t0), url: ep.sampleUrl });
      setResponseText(
        JSON.stringify(
          { error: err instanceof Error ? err.message : 'Unable to reach endpoint.' },
          null,
          2
        )
      );
    } finally {
      setRunning(false);
    }
  };

  const copySnippet = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  };

  const curlSnippet = `curl "${baseUrl}${selected.sampleUrl}"`;
  const fetchSnippet = `const res = await fetch('${baseUrl}${selected.sampleUrl}');\nconst data = await res.json();\nconsole.log(data);`;

  return (
    <div className="bg-[#F7FAF7]">
      {/* Hero */}
      <section className="border-b border-[#E2EAE4] bg-gradient-to-b from-white to-[#F0F6F1]">
        <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6 md:py-16">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#BBF7D0] bg-[#ECFDF5] px-3.5 py-1 text-xs font-semibold text-[#15803D]">
              <Code2 className="h-3.5 w-3.5" />
              AgriGo Open Data · v1
            </div>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#111E15] sm:text-4xl lg:text-5xl">
              Developer API
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#4B5D51] sm:text-base">
              Read-only REST endpoints powering live market price tracking, public farm directories,
              and farm-to-table product traceability across the AgriGo ecosystem.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: 'Zero Private Data',
                desc: 'Strictly PII-free public records. Emails, phones, and private addresses are never exposed.',
              },
              {
                icon: Zap,
                title: 'Rate-Limited & Cached',
                desc: '60 requests/min per IP with short edge caching to protect farm marketplace performance.',
              },
              {
                icon: Terminal,
                title: 'Live JSON Responses',
                desc: 'No API key required for public v1 read endpoints. Try every endpoint live below.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[#E2EAE4] bg-white p-5 shadow-[0_8px_24px_-20px_rgba(17,30,21,0.14)]"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#15803D]">
                  <item.icon className="h-4.5 w-4.5" />
                </div>
                <h2 className="mt-3 text-sm font-bold text-[#111E15]">{item.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#4B5D51]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1200px] gap-6 px-5 py-10 sm:px-6 lg:grid-cols-12">
        {/* Endpoint Catalog */}
        <div className="space-y-3 lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-[#111E15]">Available Endpoints</h2>
          {ENDPOINTS.map((ep) => {
            const active = ep.id === selectedId;
            return (
              <div
                key={ep.id}
                onClick={() => setSelectedId(ep.id)}
                className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                  active
                    ? 'border-[#15803D] bg-white shadow-[0_12px_28px_-20px_rgba(21,128,61,0.3)]'
                    : 'border-[#E2EAE4] bg-white hover:border-[#CBD7CE]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                      {ep.method}
                    </span>
                    <code className="truncate font-mono text-xs font-semibold text-[#111E15]">
                      {ep.path}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      runLiveRequest(ep);
                    }}
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg bg-[#15803D] px-2.5 text-[11px] font-semibold text-white hover:bg-[#14532D]"
                  >
                    <Play className="h-3 w-3" />
                    Try
                  </button>
                </div>
                <p className="mt-2 text-xs font-semibold text-[#111E15]">{ep.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#4B5D51]">{ep.desc}</p>
                {ep.params && (
                  <p className="mt-2 font-mono text-[11px] text-[#64766A]">
                    Params: {ep.params}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Live Inspector */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-[#E2EAE4] bg-white p-5 shadow-[0_12px_28px_-22px_rgba(17,30,21,0.16)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2EAE4] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#15803D]">Interactive Inspector</p>
                <h2 className="font-mono text-sm font-bold text-[#111E15]">
                  {selected.method} {selected.path}
                </h2>
              </div>
              <button
                type="button"
                disabled={running}
                onClick={() => runLiveRequest(selected)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#15803D] px-4 text-xs font-semibold text-white hover:bg-[#14532D] disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" />
                {running ? 'Fetching...' : 'Send Live Request'}
              </button>
            </div>

            {/* Code Snippets */}
            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#4B5D51]">cURL</span>
                  <button
                    type="button"
                    onClick={() => copySnippet(curlSnippet, 'curl')}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D]"
                  >
                    {copiedId === 'curl' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedId === 'curl' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl bg-[#111E15] p-3 font-mono text-[11px] leading-relaxed text-[#D1FAE5]">
                  {curlSnippet}
                </pre>
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#4B5D51]">JavaScript fetch</span>
                  <button
                    type="button"
                    onClick={() => copySnippet(fetchSnippet, 'fetch')}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D]"
                  >
                    {copiedId === 'fetch' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedId === 'fetch' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl bg-[#111E15] p-3 font-mono text-[11px] leading-relaxed text-[#D1FAE5]">
                  {fetchSnippet}
                </pre>
              </div>
            </div>

            {/* Live JSON Output */}
            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#4B5D51]">Live Response</span>
                {responseMeta && (
                  <span className="font-mono text-[11px] text-[#64766A]">
                    HTTP {responseMeta.status} · {responseMeta.ms}ms
                  </span>
                )}
              </div>
              <pre className="max-h-96 overflow-auto rounded-xl border border-[#E2EAE4] bg-[#F7FAF7] p-4 font-mono text-[11px] leading-relaxed text-[#111E15]">
                {running
                  ? '// Loading live response from AgriGo server...'
                  : responseText || '// Click "Send Live Request" or "Try" on any endpoint to inspect real JSON output.'}
              </pre>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2EAE4] bg-white p-5">
            <p className="text-xs text-[#4B5D51]">
              Looking to view prices visually instead of JSON?
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/prices')}
              className="rounded-xl border border-[#CBD7CE] bg-[#F7FAF7] px-4 py-2 text-xs font-semibold text-[#15803D] hover:border-[#15803D]"
            >
              Open Live Market Prices
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
