import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import Landing, { FileButton } from './components/Landing';
import Documentation from './components/Documentation';
import { Empty, Progress } from './components/ui';
import { analyzeLineage, loadSampleSql } from './lineage/client';
import type { LineageResult, SqlFile } from './lineage/types';
import { analyzeRun, type Analysis } from './spark/analyze';
import { fetchSample, parseInWorker, SAMPLE_RUNS } from './spark/client';

// Views (and their chart, graph and editor libraries) load on first use, so the landing page stays light.
const SparkView = lazy(() => import('./views/spark/SparkView'));
const LineageView = lazy(() => import('./views/lineage/LineageView'));
const PipelineMap = lazy(() => import('./views/map/PipelineMap'));

export type Mode = 'home' | 'spark' | 'lineage' | 'map' | 'docs';

interface Busy {
  label: string;
  progress: number;
}

const isSql = (f: File) => /\.sql$/i.test(f.name);
const isManifest = (f: File) => /manifest\.json$/i.test(f.name);

export default function App() {
  const [mode, setMode] = useState<Mode>('home');
  const [compare, setCompare] = useState(false);
  const [runs, setRuns] = useState<Analysis[]>([]);
  const [busy, setBusy] = useState<Busy | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [lineage, setLineage] = useState<LineageResult | null>(null);
  const [files, setFiles] = useState<SqlFile[]>([]);
  const [dialect, setDialect] = useState('databricks');
  const [lineageStatus, setLineageStatus] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [mode]);

  // ------------------------------------------------------------ Spark
  const ingestSpark = useCallback(async (items: { blob: Blob; name: string }[], replace = false) => {
    const out: Analysis[] = [];
    for (const [i, it] of items.entries()) {
      const label = `Reading ${it.name}${items.length > 1 ? ` (${i + 1}/${items.length})` : ''}`;
      setBusy({ label, progress: 0 });
      const run = await parseInWorker(it.blob, it.name, (p) => setBusy({ label, progress: p }));
      setBusy({ label: `Analysing ${it.name}…`, progress: 1 });
      out.push(analyzeRun(run));
    }
    // Keep at most two runs (for before/after), oldest first.
    setRuns((prev) => [...(replace ? [] : prev), ...out].sort((a, b) => a.summary.start - b.summary.start).slice(-2));
    setBusy(null);
  }, []);

  // ---------------------------------------------------------- Lineage
  const runLineage = useCallback(async (input: { files?: SqlFile[]; manifest?: string; dialect?: string }) => {
    setLineageStatus('Starting the lineage engine…');
    try {
      const res = await analyzeLineage(input, setLineageStatus);
      setLineage(res);
      if (res.dialect) setDialect(res.dialect);
      return res;
    } finally {
      setLineageStatus(null);
    }
  }, []);

  const onFiles = useCallback(
    async (dropped: File[]) => {
      if (dropped.length === 0) return;
      setError(null);
      const sql = dropped.filter(isSql);
      const manifest = dropped.find(isManifest);
      const spark = dropped.filter((f) => !isSql(f) && !isManifest(f));
      const jobs: Promise<unknown>[] = [];
      if (sql.length || manifest) {
        jobs.push(
          (async () => {
            if (manifest) {
              await runLineage({ manifest: await manifest.text() });
              setFiles([]);
            } else {
              const loaded = await Promise.all(
                sql.map(async (f) => ({
                  name: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
                  sql: await f.text(),
                })),
              );
              loaded.sort((a, b) => a.name.localeCompare(b.name));
              setFiles(loaded);
              await runLineage({ files: loaded, dialect });
            }
            if (!spark.length) setMode(mode === 'map' && runs.length ? 'map' : 'lineage');
          })(),
        );
      }
      if (spark.length) {
        setCompare(spark.length === 2);
        jobs.push(
          ingestSpark(
            spark.map((f) => ({ blob: f, name: f.name })),
            spark.length === 2,
          ),
        );
      }
      const results = await Promise.allSettled(jobs);
      const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (spark.length && !failed) setMode(sql.length || manifest || (mode === 'map' && lineage) ? 'map' : 'spark');
      if (failed) setError(failed.reason instanceof Error ? failed.reason.message : String(failed.reason));
      setBusy(null);
    },
    [dialect, ingestSpark, runLineage, mode, runs.length, lineage],
  );

  const loadDemo = useCallback(
    async (target: Mode, compareRuns = false) => {
      setCompare(compareRuns);
      setError(null);
      const spark = (async () => {
        const items = await Promise.all(
          SAMPLE_RUNS.map(async (r) => ({
            name: `nightly_orders_etl.${r}.eventlog.gz`,
            blob: await fetchSample(`nightly_orders_etl.${r}.eventlog.gz`),
          })),
        );
        await ingestSpark(items, true);
        if (target === 'spark') setMode('spark');
      })();
      const sql = (async () => {
        const sample = await loadSampleSql();
        setFiles(sample);
        setDialect('databricks');
        await runLineage({ files: sample, dialect: 'databricks' });
      })();
      const results = await Promise.allSettled([spark, sql]);
      const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (failed) setError(failed.reason instanceof Error ? failed.reason.message : String(failed.reason));
      else if (target !== 'spark') setMode(target);
      setBusy(null);
    },
    [ingestSpark, runLineage],
  );

  const onDemo = () => loadDemo(mode === 'map' || mode === 'lineage' ? mode : 'spark');

  const reanalyse = useCallback(async () => {
    setError(null);
    try {
      await runLineage({ files, dialect });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [files, dialect, runLineage]);

  // Accept drops anywhere on the page, not just on the landing drop zones.
  useEffect(() => {
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer?.files.length) onFiles([...e.dataTransfer.files]);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [onFiles]);

  const pending = !!busy || !!lineageStatus;
  const status = (
    <>
      {busy && <Progress value={busy.progress} label={busy.label} />}
      {lineageStatus && (
        <Progress
          value={0.5}
          label={`Lineage: ${lineageStatus} (the first run downloads Python + sqlglot, about 13 MB, then it is cached)`}
        />
      )}
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
    </>
  );

  const modes: { id: Mode; label: string; ready: boolean }[] = [
    { id: 'home', label: 'Data Hub', ready: true },
    { id: 'spark', label: 'Spark Doctor', ready: runs.length > 0 },
    { id: 'lineage', label: 'Lineage Explorer', ready: !!lineage },
    { id: 'map', label: 'Pipeline map', ready: !!lineage && runs.length > 0 },
    { id: 'docs', label: 'Documentation', ready: true },
  ];

  const active = modes.find((m) => m.id === mode)!;
  return (
    <div className={`app mode-${mode}`}>
      <div className="workspace">
        {mode !== 'home' && (
          <header className="topbar">
            <button className="mobile-brand" onClick={() => setMode('home')} aria-label="PipeScope home">
              <img className="pipe-mark" src="./pipe-mark.svg" alt="" />PIPESCOPE
            </button>
            <nav className="editorial-nav" aria-label="Main navigation">
              {modes.map((m) => (
                <button
                  key={m.id}
                  className={mode === m.id ? 'active' : ''}
                  aria-current={mode === m.id ? 'page' : undefined}
                  onClick={() => setMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </nav>
            <span className="privacy" title="Event logs and SQL are processed inside this browser tab. Nothing is uploaded.">
              <i />
              <span>runs in your browser</span>
              <b>│</b>
              <span className="runtime">▣ Pyodide &amp; Web Workers</span>
            </span>
            <span className="spacer" />
            <a
              className="github-button"
              href="https://github.com/adityamalviya04692/Project-PipeScope"
              target="_blank"
              rel="noreferrer"
            >
              GitHub ↗
            </a>
            <button className="btn header-demo" onClick={onDemo} disabled={pending}>
              Explore demo ↗
            </button>
          </header>
        )}

        <main className="main">
          <div className="view-enter" key={mode}>
            {mode === 'home' && (
              <Landing
                loadDemo={loadDemo}
                onFiles={onFiles}
                onDemo={onDemo}
                busy={pending}
                status={status}
                onOpen={setMode}
              />
            )}
            {mode === 'docs' && <Documentation onDemo={onDemo} busy={pending} />}
            {mode !== 'home' && status}
            {!active.ready && (
              <Empty>
                <h2>{active.label}</h2>
                <p>
                  {mode === 'spark'
                    ? 'Choose one Spark event log or two runs to compare. Plain and gzipped logs are supported.'
                    : mode === 'lineage'
                      ? 'Choose SQL files or a compiled dbt manifest.json to trace column dependencies.'
                      : !runs.length && !lineage
                        ? 'Choose a Spark event log together with its SQL files or dbt manifest to connect runtime and lineage.'
                        : !runs.length
                          ? 'Add the matching Spark event log to your lineage graph.'
                          : 'Add the matching SQL files or dbt manifest to your Spark run.'}
                </p>
                <FileButton onFiles={onFiles} busy={pending} kind={mode} />
                <button className="btn ghost" onClick={onDemo} disabled={pending}>
                  Load demo pipeline
                </button>
                <p>Or drop files anywhere. Analysis runs in this tab.</p>
              </Empty>
            )}
            <Suspense fallback={<Progress value={0.3} label="Loading view…" />}>
              {mode === 'spark' && runs.length > 0 && (
                <SparkView compare={compare} runs={runs} onSwap={() => setRuns(([a, b]) => [b, a])} />
              )}
              {mode === 'lineage' && lineage && (
                <LineageView
                  result={lineage}
                  files={files}
                  dialect={dialect}
                  busy={!!lineageStatus}
                  onFilesChange={(f, d) => (setFiles(f), setDialect(d))}
                  onAnalyze={reanalyse}
                />
              )}
              {mode === 'map' && lineage && runs.length > 0 && <PipelineMap lineage={lineage} runs={runs} />}
            </Suspense>
          </div>
        </main>
        <footer className="site-end">
          <nav aria-label="Footer">
            <div>
              {modes.map((m) => (
                <button key={m.id} onClick={() => (m.id === mode ? window.scrollTo(0, 0) : setMode(m.id))}>
                  {m.label}
                </button>
              ))}
            </div>
            <div>
              <a href="https://github.com/adityamalviya04692/Project-PipeScope" target="_blank" rel="noreferrer">
                GitHub ↗
              </a>
              <a
                href="https://github.com/adityamalviya04692/Project-PipeScope/blob/main/LICENSE"
                target="_blank"
                rel="noreferrer"
              >
                MIT license ↗
              </a>
            </div>
          </nav>
          <button
            className="signature"
            onClick={() => (mode === 'home' ? window.scrollTo(0, 0) : setMode('home'))}
            aria-label="PipeScope home"
          >
            PIPESCOPE
          </button>
          <div>
            <span>Built by Aditya Malviya</span>
            <span>Files stay in your browser</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
