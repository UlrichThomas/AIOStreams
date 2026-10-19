import React from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { api } from '@/lib/api';

export type UsenetWindow = '24h' | '7d' | '30d' | 'all';

/** Sentinel sent back in place of an unchanged provider password. */
export const PROVIDER_SECRET_MASK = '__stored__';

export type ProviderState =
  | 'online'
  | 'connecting'
  | 'offline'
  | 'auth_failed'
  | 'disabled';

export interface LiveTiles {
  activeStreams: number;
  currentBytesPerSec: number;
  peakBytesPerSec: number;
  articlesLastMinute: number;
  errorsLastMinute: number;
  memoryHeld: number;
  memoryBudget: number;
  bytesLastMinute: number;
}

export interface ProviderPoolInfo {
  id: string;
  name?: string;
  state: ProviderState;
  total: number;
  idle: number;
  acquired: number;
  available: number;
  max: number;
  tripped: boolean;
  throttled: boolean;
  isBackup: boolean;
  freeSlots: number;
  throughput: number;
  /** Requests waiting in the pool's queues (not yet on a connection). */
  queued: number;
  /** Epoch ms of the last successful dial; undefined if never dialed. */
  lastDialOkAt?: number;
  /** Most recent failed dial attempt (not cleared by later successes). */
  lastDialError?: { at: number; kind: string; message: string };
}

export interface PoolInfo {
  providers: ProviderPoolInfo[];
  globalDownloadsInUse: number;
  globalDownloadMax: number;
  /** In-use permits whose transfer has actually started on a connection. */
  globalDownloadsOnWire: number;
  /** Fetches still waiting for a semaphore permit (e.g. prefetch bursts). */
  globalDownloadsWaiting: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  diskBytes: number;
  diskCount: number;
  diskHits: number;
}

export interface ProviderLiveInfo {
  state: ProviderState;
  active: number;
  idle: number;
  total: number;
  max: number;
  available: number;
  tripped: boolean;
}

export interface UsenetProviderStatRow {
  id: string;
  name?: string;
  host: string;
  enabled: boolean;
  isBackup: boolean;
  priority: number;
  live: ProviderLiveInfo;
  articles: number;
  bytes: number;
  errors: number;
  missing: number;
  undecodable: number;
  avgLatencyMs: number | null;
  avgArticleMs: number;
  avgBytesPerSec: number;
  errorRate: number;
  missRate: number;
  undecodableRate: number;
  articleShare: number;
  removed: boolean;
}

export interface UsenetThroughputPoint {
  bucketMs: number;
  articles: number;
  bytes: number;
  errors: number;
  missing: number;
  undecodable: number;
  avgLatencyMs: number | null;
  avgBytesPerSec: number;
}

/** Per-indexer grab aggregates over the window (import-time outcomes only). */
export interface UsenetIndexerStatRow {
  indexer: string;
  grabs: number;
  ok: number;
  degraded: number;
  failed: number;
  failedMissing: number;
  failedFetch: number;
  fetchAuth: number;
  fetchLimited: number;
  successRate: number;
  grabShare: number;
  avgGrabMs: number | null;
  avgImportMs: number | null;
  lastError?: { status?: number; message: string; atMs: number };
  searchRequests: number;
  searchFailed: number;
  searchEmpty: number;
  searchAuth: number;
  searchLimited: number;
  searchTimeout: number;
  searchSuccessRate: number;
  avgSearchMs: number | null;
  results: number;
  searchHits: number;
  avgResults: number | null;
  resultsShare: number;
  lastSearchError?: { status?: number; message: string; atMs: number };
  uniqRequests: number;
  uniqReleases: number;
  uniqUnique: number;
  uniqSole: number;
  uniqueRate: number | null;
  soleRate: number | null;
  /** Distinct releases per request by resolution × quality (raw results). */
  qualityMix: UsenetIndexerQualityCell[];
  /** Wilson lower bound of grab success plus a uniqueness bonus; null without enough grabs. */
  rankScore: number | null;
  /** Suggested addon order (1 = prefer); null when unranked. */
  suggestedRank: number | null;
  /** Times another indexer's NZB failed and this one's copy played. */
  rescuedOthers: number;
  /** Times this indexer's NZB failed and another's copy played. */
  wasRescued: number;
  /** Playback grab outcomes by post age, in bucket order. */
  ageMix: UsenetIndexerAgeCell[];
}

/** Playback grab outcomes for one post-age bucket. */
export interface UsenetIndexerAgeCell {
  ageBucket: string;
  ok: number;
  degraded: number;
  failed: number;
  /** Subset of `failed`: articles dead on every provider. */
  failedMissing: number;
  /** Refused before import: the blocklist already knew the post dead. */
  blocklisted: number;
}

export interface PlaybackServiceRow {
  service: string;
  plays: number;
  ok: number;
  avgMs: number | null;
}

/** One content kind's plays over a window. */
export interface PlaybackSummary {
  plays: number;
  ok: number;
  downloading: number;
  error: number;
  abandoned: number;
  latency: { bucket: string; plays: number }[];
  p50Bucket: string | null;
  p90Bucket: string | null;
  slowShare: number | null;
  avgMs: number | null;
  rescuedSameRelease: number;
  rescuedOtherRelease: number;
  depth: { rank: string; plays: number }[];
  /** Failed, unavailable and aborted attempts per play, every result counted. */
  wastedPerPlay: number | null;
  byService: PlaybackServiceRow[];
}

/** Same-release failover rescues: `loser`'s NZB failed, `winner`'s played. */
export interface UsenetIndexerHeadToHeadRow {
  winner: string;
  loser: string;
  rescues: number;
}

export interface UsenetIndexerQualityCell {
  resolution: string;
  quality: string;
  releases: number;
}

export interface UsenetStatsOverview {
  window: UsenetWindow;
  generatedAt: number;
  bucketMs: number;
  live: LiveTiles;
  pool: PoolInfo;
  cache: CacheStats;
  totals: {
    articles: number;
    bytes: number;
    errors: number;
    missing: number;
    undecodable: number;
    avgLatencyMs: number | null;
    avgArticleMs: number;
    avgBytesPerSec: number;
  };
  providers: UsenetProviderStatRow[];
  indexers: UsenetIndexerStatRow[];
  headToHead: UsenetIndexerHeadToHeadRow[];
  ageTotals: UsenetIndexerAgeCell[];
  playback: { usenet: PlaybackSummary; debrid: PlaybackSummary };
  throughput: UsenetThroughputPoint[];
  firstSeenAt?: number;
}

/** One in-flight read stream for the live "Streams" view. */
export interface LiveStreamInfo {
  id: string;
  nzbHash: string;
  filename?: string;
  size: number;
  start: number;
  bytesServed: number;
  bytesPerSec: number;
  openedAt: number;
}

export interface LiveStats {
  live: LiveTiles;
  pool: PoolInfo;
  cache: CacheStats;
  streams: LiveStreamInfo[];
  /**
   * The server's sampling interval, present only on streamed frames.
   */
  tickMs?: number;
}

/** Ease window when no frame has arrived yet. */
export const LIVE_FRAME_FALLBACK_MS = 500;

/** How long the UI should take to ease from the last live frame to this one. */
export function liveFrameMs(d: LiveStats | undefined): number {
  return d?.tickMs ?? LIVE_FRAME_FALLBACK_MS;
}

export interface MaskedProvider {
  id: string;
  name?: string;
  host: string;
  port: number;
  tls: boolean;
  tlsSkipVerify?: boolean;
  username?: string;
  maxConnections: number;
  pipelineDepth?: number;
  priority: number;
  isBackup?: boolean;
  enabled?: boolean;
  hasPassword: boolean;
}

export interface ProviderTestResult {
  ok: boolean;
  latencyMs?: number;
  error?: string;
  code?: string;
}

export interface ProviderSpeedTestResult {
  ok: boolean;
  bytesPerSec?: number;
  bytes?: number;
  durationMs?: number;
  segments?: number;
  pipelineDepth?: number;
  connections?: number;
  error?: string;
  code?: string;
}

const ROOT = ['dashboard', 'usenet'] as const;

export type UsenetStatsResetTarget =
  | 'providers'
  | 'indexers'
  | 'playback'
  | 'all';

export interface UsenetStatsResetInput {
  target: UsenetStatsResetTarget;
  /** Provider id or indexer label; omit to reset every row of that kind. */
  id?: string;
  /** Inclusive lower bound on the hour bucket. */
  sinceMs?: number;
  /** Report what would be removed without removing it. */
  dryRun?: boolean;
}

export interface UsenetStatsResetResult {
  dryRun: boolean;
  providerRows: number;
  providerArticles: number;
  providerBytes: number;
  indexerRows: number;
  indexerGrabs: number;
  indexerSearches: number;
  indexerQualityRows: number;
  indexerAgeRows: number;
  playbackRows: number;
  plays: number;
  lastErrorRows: number;
}

export function useUsenetStats(window: UsenetWindow) {
  return useQuery({
    queryKey: [...ROOT, 'stats', window],
    queryFn: () =>
      api<UsenetStatsOverview>(`/dashboard/usenet/stats?window=${window}`),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

const LIVE_QUERY_KEY = [...ROOT, 'live'] as const;

/**
 * The live stream is shared: `useUsenetLive` can mount in more than one place,
 * and browsers cap concurrent connections per host, so refcount a single
 * EventSource instead of opening one per consumer.
 */
let liveSource: EventSource | null = null;
let liveRefs = 0;

function subscribeLive(qc: QueryClient): () => void {
  liveRefs++;
  if (!liveSource) {
    liveSource = new EventSource('/api/v1/dashboard/usenet/live/stream', {
      withCredentials: true,
    });
    // Browsers auto-reconnect SSE on transient errors; nothing to do on error.
    liveSource.onmessage = (e) => {
      try {
        qc.setQueryData(LIVE_QUERY_KEY, JSON.parse(e.data) as LiveStats);
      } catch {
        /* ignore a malformed frame */
      }
    };
  }
  return () => {
    if (--liveRefs > 0) return;
    liveSource?.close();
    liveSource = null;
  };
}

export function useUsenetLive(enabled = true) {
  const qc = useQueryClient();
  React.useEffect(() => {
    if (!enabled) return;
    return subscribeLive(qc);
  }, [qc, enabled]);
  return useQuery({
    queryKey: LIVE_QUERY_KEY,
    queryFn: () => api<LiveStats>('/dashboard/usenet/live'),
    staleTime: Infinity,
    enabled,
  });
}

export function useUsenetGlance() {
  return useQuery({
    queryKey: [...ROOT, 'live', 'glance'] as const,
    queryFn: () => api<LiveStats>('/dashboard/usenet/live'),
    staleTime: 5_000,
    refetchInterval: 10_000,
  });
}

/**
 * Wipe recorded rollups.
 */
export function useResetUsenetStats() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UsenetStatsResetInput) =>
      api<UsenetStatsResetResult>('POST /dashboard/usenet/stats/reset', {
        body: { confirm: true, ...input },
      }),
    onSuccess: (_data, input) => {
      if (!input.dryRun) qc.invalidateQueries({ queryKey: [...ROOT, 'stats'] });
    },
  });
}

export function useUsenetProviders() {
  return useQuery({
    queryKey: [...ROOT, 'providers'],
    queryFn: () =>
      api<{ providers: MaskedProvider[] }>('/dashboard/usenet/providers'),
    staleTime: 10_000,
  });
}

export function useSaveProviders() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (providers: unknown[]) =>
      api<{ providers: MaskedProvider[] }>('PUT /dashboard/usenet/providers', {
        body: { providers },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...ROOT, 'providers'] });
      qc.invalidateQueries({ queryKey: [...ROOT, 'stats'] });
    },
  });
}

export function useTestProvider() {
  return useMutation({
    mutationFn: (provider: Record<string, unknown>) =>
      api<ProviderTestResult>('POST /dashboard/usenet/providers/test', {
        body: provider,
      }),
  });
}

export function useSpeedTestProvider() {
  return useMutation({
    mutationFn: (id: string) =>
      api<ProviderSpeedTestResult>(
        `POST /dashboard/usenet/providers/${encodeURIComponent(id)}/speedtest`
      ),
  });
}
