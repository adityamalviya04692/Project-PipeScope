import { useMotion } from '../motion';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Mode } from '../App';
import { Cable, Connection, Opening, type Destination } from './Opening';
import StageReplay from './StageReplay';

type InputProps = { onFiles: (files: File[]) => void; busy: boolean };
export function FileButton({ kind, onFiles, busy }: InputProps & { kind: Mode }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className="btn" disabled={busy} onClick={() => input.current?.click()}>
        {kind === 'spark' ? 'Choose event logs' : kind === 'lineage' ? 'Choose SQL files or manifest' : 'Choose files'}
      </button>
      <input
        hidden
        type="file"
        multiple
        ref={input}
        accept={kind === 'lineage' ? '.sql,.json' : undefined}
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
    </>
  );
}

const rows = [
  ['Spark event logs', 'Spark', 'Find skew, spill and idle cores', 'logs', '#1c231a', '#aee76e'],
  ['Compare two runs', 'Spark', 'Select two logs from the same job', 'compare', '#aee76e', '#606a30'],
  ['SQL files', 'Lineage', 'Trace columns across queries', 'sql', '#a6c0da', '#ee3010'],
  ['dbt manifest', 'Lineage', 'Explore compiled models, tests and docs', 'manifest', '#890143', '#ffc6ef'],
  ['Pipeline map', 'Combined', 'Select logs and SQL files together', 'map', '#ffc6ef', '#890143'],
  ['Nightly orders demo', 'Combined', 'Open two sample runs and their SQL', 'demo', '#ef3214', '#e9ecdb'],
] as const;
const filters = ['All', 'Spark', 'Lineage', 'Combined'];
const pillars = [
  ['Diagnose', 'Spark Doctor', 'spark', '#606e22', '#b9d1eb'],
  ['Compare', 'Two Spark runs', 'files', '#ed3213', '#fff3dc'],
  ['Trace', 'Lineage Explorer', 'lineage', '#694102', '#c6e86f'],
  ['Connect', 'Pipeline Map', 'map', '#ffc6ef', '#546021'],
] as const;
const previews = [
  ['overview', 'Spot the bottleneck', 'Spark Doctor', 'spark'],
  ['graph', 'Follow a column', 'Lineage Explorer', 'lineage'],
  ['map', 'See downstream impact', 'Pipeline Map', 'map'],
  ['compare', 'Measure the change', 'Before vs after', 'spark'],
] as const;

function Directory({ onFiles, onDemo, busy }: InputProps & { onDemo: () => void }) {
  const [filter, setFilter] = useState('All');
  const [expanded, setExpanded] = useState(false);
  const inputs = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLElement>(null);
  return (
    <section
      className="directory"
      id="files"
      tabIndex={-1}
      ref={list}
      onPointerMove={(e) => {
        const el = list.current!;
        el.style.setProperty('--px', Math.min(e.clientX + 18, innerWidth - 155) + 'px');
        el.style.setProperty('--py', Math.min(e.clientY + 18, innerHeight - 60) + 'px');
      }}
    >
      <h2>
        Open your
        <br />
        pipeline files
      </h2>
      <p>Choose files below or drop them anywhere on the page.</p>
      <div className="filter-bar">
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {filter === 'All' ? 'Input type' : filter} <span>{expanded ? '⌃' : '⌄'}</span>
        </button>
        {expanded && (
          <div>
            {filters.map((f) => (
              <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f} <sup>{rows.filter((r) => f === 'All' || r[1] === f).length}</sup>
              </button>
            ))}
          </div>
        )}
      </div>
      <input
        ref={inputs}
        hidden
        type="file"
        multiple
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      {rows
        .filter((r) => filter === 'All' || r[1] === filter)
        .map(([title, category, description, kind, color, cable]) => (
          <button
            className="file-row"
            disabled={busy}
            key={kind}
            style={
              { '--paper': color, '--ink': kind === 'logs' || kind === 'manifest' ? '#fff' : '#161810' } as CSSProperties
            }
            onClick={() => {
              if (kind === 'demo') return onDemo();
              const input = inputs.current!;
              input.accept = kind === 'sql' ? '.sql' : kind === 'manifest' ? '.json' : '';
              input.multiple = kind !== 'manifest';
              input.click();
            }}
          >
            <Cable color={cable} />
            <span>
              <strong>{title}</strong>
              <small>{category}</small>
            </span>
            <span>{description}</span>
            <span aria-hidden="true">↗</span>
            <span className="pointer-note" aria-hidden="true">
              <b>{kind === 'demo' ? 'ETL' : category.slice(0, 3)}</b>
              {kind === 'demo' ? 'Run demo' : 'Choose files'}
            </span>
          </button>
        ))}
    </section>
  );
}

export default function Landing({
  onFiles,
  onDemo,
  onOpen,
  busy,
  status,
  loadDemo,
}: InputProps & {
  loadDemo: (mode: Mode, compare: boolean) => void;
  onDemo: () => void;
  onOpen: (mode: Mode) => void;
  status: ReactNode;
}) {
  const motion = useMotion();
  useEffect(() => {
    if (!motion) return;
    const targets = document.querySelectorAll<HTMLElement>(
      '.directory h2, .directory p, .filter-bar, .file-row, .showcase > *, .local-strip h2, .local-strip button, .replay > *, .closing > *, .site-end nav, .signature'
    );
    const observer = new IntersectionObserver(entries => {
      let delay = 0;
      for(const entry of entries) {
        const el = entry.target as HTMLElement;
        if(entry.isIntersecting) {
          el.style.setProperty('--delay', Math.min(delay,210)+'ms');
          el.classList.add('arrived');
          delay += 65;
        } else if(entry.boundingClientRect.top > 0) el.classList.remove('arrived');
      }
    },{ rootMargin: '0px 0px -4% 0px' });
    targets.forEach(el => observer.observe(el));
    return () => {
      observer.disconnect();
      targets.forEach(el => el.classList.remove('arrived'));
    };
  }, [motion]);
  const go = (id: Destination) => {
    if (id !== 'files') return onOpen(id);
    const files = document.getElementById('files')!;
    files.focus({ preventScroll: true });
    files.scrollIntoView({ block: 'start' });
  };
  return (
    <div className="front">
      <Opening go={go} demo={onDemo} busy={busy} />
      <div className="front-status" aria-live="polite">
        {status}
      </div>
      <Connection />
      <section className="pillars" aria-label="Pipeline tools">
        {pillars.map(([name, detail, id, background, color], i) => (
          <button key={name} style={{ background, color, '--level': i } as CSSProperties} onClick={() => go(id)}>
            <span>{name}</span>
            <small>{detail} ↗</small>
          </button>
        ))}
      </section>
      <Directory onFiles={onFiles} onDemo={onDemo} busy={busy} />
      <section className="showcase">
        <h2>
          Inside the
          <br />
          nightly
          <br />
          orders demo
        </h2>
        {previews.map(([image, title, label, id]) => (
          <button
            key={image}
            disabled={busy}
            onClick={() => loadDemo(id, image === 'compare')}
            onPointerEnter={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty('--ox', e.clientX - rect.left + 'px');
              e.currentTarget.style.setProperty('--oy', e.clientY - rect.top + 'px');
            }}
          >
            <img loading="lazy" src={'./' + image + '.webp'} alt="" />
            <span>
              <b>{title}</b>
              {label} · Run demo ↗
            </span>
          </button>
        ))}
      </section>
      <section className="local-strip">
        <h2>
          Your data stays
          <br />
          in your browser
        </h2>
        <div>
          {[
            ['Spark event logs', 'Web Workers parse plain or gzipped logs in the background.'],
            ['SQL and dbt', 'Python and sqlglot download on first use and run locally through Pyodide.'],
            ['Open source', 'Read the processing steps and learn how to prepare your files.'],
          ].map(([title, detail]) => (
            <button key={title} onClick={() => go('docs')}>
              {detail}
              <b>{title} ↗</b>
            </button>
          ))}
        </div>
      </section>
      <section className="replay">
        <h2>
          One slow task
          <br />
          held up the run
        </h2>
        <p>
          In the sample job, one task read 4.2 GB while the median task read 26 MB. Watch the same workload finish in 4.5
          minutes after tuning.
        </p>
        <StageReplay />
      </section>
      <section className="closing">
        <h2>Find your slowest stage</h2>
        <div>
          <button onClick={() => go('files')}>Open files</button>
          <button onClick={onDemo} disabled={busy}>
            Run demo ↗
          </button>
        </div>
      </section>
    </div>
  );
}
