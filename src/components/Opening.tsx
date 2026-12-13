import { toggleMotion, useMotion } from '../motion';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Mode } from '../App';

const sections = [
  ['spark', 'Spark Doctor'],
  ['lineage', 'Lineage Explorer'],
  ['map', 'Pipeline Map'],
  ['files', 'Open files'],
  ['docs', 'Documentation'],
] as const;
export type Destination = Mode | 'files';

const tags = [
  ['Skew', 49, 15, '#890143'],
  ['Spark', 29, 42, '#bfe365'],
  ['Lineage', 85, 42, '#f6b2da'],
  ['SQL', 6, 18, '#a6c0da'],
  ['Shuffle', 27, 6, '#f6b2da'],
  ['Spill', 68, 19, '#cbc9a0'],
  ['Tasks', 92, 11, '#ff5732'],
  ['Stages', 12, 58, '#890143'],
  ['dbt', 80, 63, '#aee76e'],
  ['Columns', 92, 80, '#a6c0da'],
  ['Workers', 31, 85, '#f6b2da'],
  ['Joins', 11, 92, '#cbc9a0'],
  ['Runtime', 66, 93, '#ff5732'],
  ['Tables', 53, 79, '#aee76e'],
] as const;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const phase = (p: number, a: number, b: number) => {
  const t = clamp((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function LocalClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time dateTime={now.toISOString()}>
      {now.toLocaleDateString('en-US', { dateStyle: 'long' })}
      <br />
      {now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
    </time>
  );
}

export function Opening({ go, demo, busy }: { go: (id: Destination) => void; demo: () => void; busy: boolean }) {
  const root = useRef<HTMLElement>(null);
  const motion = useMotion();
  const menu = useRef<HTMLDialogElement>(null);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = root.current!;
    const grid = el.querySelector<HTMLElement>('.photo-grid')!;
    const stage = el.querySelector<HTMLElement>('.opening-stage')!;
    const chips = [...el.querySelectorAll<HTMLElement>('.signal')];
    const photo = grid.querySelector('img')!;
    let last = 0,
      frame = 0;
    function paint() {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      bar.current?.classList.toggle('away', y > 70 && y >= last && !menu.current?.open);
      const width = stage.clientWidth, height = stage.clientHeight;
      const distance = el.offsetHeight - stage.offsetHeight;
      const previous = last;
      last = y;
      if (y > el.offsetHeight && previous > el.offsetHeight) return;
      const p = !motion ? 0 : clamp(y / Math.max(1, distance));
      const exit = phase(p, 0.81, 1);
      grid.inert = p > 0.22;
      const set = (k: string, v: number) => el.style.setProperty('--' + k, String(v));
      set('fade', phase(p, 0, 0.22));
      set('wash', phase(p, 0.1, 0.47));
      set('appear', phase(p, 0.42, 0.6));
      set('exit', exit);
      chips.forEach((chip, i) => {
        const t = phase(p, 0.19 + i * 0.009, 0.54 + i * 0.009);
        const [, x, z] = tags[i];
        const x0 = [50, 16.667, 83.333][i % 3],
          y0 = i % 3 === 0 ? 25 : 75;
        const lift = Math.sin(t * Math.PI);
        const cx = x0 + (x - x0) * t + lift * (i % 2 ? 9 : -9);
        const cy = y0 + (z - y0) * t - lift * 8 + exit * (z - 50) * .32;
        chip.style.transform = `translate3d(${cx*width/100}px,${cy*height/100}px,0)`;
        chip.style.opacity = String((i < 3 ? phase(p, 0.02, 0.19) : phase(p, 0.34, 0.5)) * (1 - exit));
        if (i < 3) {
          chip.style.width = 'calc(' + (1 - t) * 33.334 + '% + ' + t * (tags[i][0].length * 0.64 + 0.8) + 'em)';
          chip.style.height = 'calc(' + (1 - t) * 50 + '% + ' + t * 1.45 + 'em)';
        }
      });
    }
    const draw = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    paint();
    addEventListener('scroll', draw, { passive: true });
    addEventListener('resize', draw);
    function pan(e: PointerEvent) {
      if (e.pointerType !== 'mouse' || !motion || grid.inert) return;
      photo.style.translate = `${(0.5-e.clientX/innerWidth)*2}% ${(0.5-e.clientY/innerHeight)*2}%`;
    }
    function reset() { photo.style.translate = ''; }
    grid.addEventListener('pointermove',pan);
    grid.addEventListener('pointerleave',reset);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', draw);
      removeEventListener('resize', draw);
      grid.removeEventListener('pointermove',pan);
      grid.removeEventListener('pointerleave',reset);
      reset();
    };
  }, [motion]);
  const control = <button className="motion-switch" onClick={toggleMotion} aria-pressed={motion} aria-label="Animations">
    <i aria-hidden="true"/>{motion ? 'Motion on' : 'Motion off'}
  </button>;
  const links = sections.map(([id, name]) => (
    <button
      key={id}
      onClick={() => {
        menu.current?.close();
        go(id);
      }}
    >
      <span>{name}</span>
      <span aria-hidden="true">→</span>
    </button>
  ));
  return (
    <>
      <header className="mast" ref={bar}>
        <div className="mast-info"><LocalClock />{control}</div>
        <button className="mast-brand" onClick={() => window.scrollTo(0, 0)}>
          PIPESCOPE
        </button>
        <button className="action" disabled={busy} onClick={demo}>
          {busy ? 'Loading…' : 'Run demo'}
        </button>
        <button
          className="menu-trigger"
          aria-label="Open menu"
          aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}
        >
          <i />
          <i />
          <i />
        </button>
      </header>
      <dialog ref={menu} className="nav-dialog" aria-label="Navigation">
        <button onClick={() => menu.current?.close()}>Close ×</button>
        <nav>{links}</nav>{control}
      </dialog>
      <section className="opening" ref={root} aria-label="PipeScope">
        <div className="opening-stage">
          <div className="photo-grid">
            <img src="./exchange.webp" alt="" fetchPriority="high" />
            <i />
            <i />
            <i />
            <nav aria-label="Main navigation">{links}</nav>
            <h1>
              {['See why', 'your', 'pipeline', 'slows'].map((word, i) => (
                <span key={word}>
                  <b style={{ animationDelay: 0.72 + i * 0.075 + 's' }}>{word} </b>
                </span>
              ))}
            </h1>
          </div>
          <div className="constellation" aria-hidden="true">
            {tags.map(([name, , , color]) => (
              <span
                key={name}
                className="signal"
                style={{ backgroundColor: color, color: color === '#890143' ? 'white' : undefined }}
              >
                <span>{name}</span>
              </span>
            ))}
          </div>
          <h2>
            Trace each
            <br />
            column to
            <br />
            its source
          </h2>
        </div>
      </section>
    </>
  );
}

// Segmented strokes follow the same path, so the bands stay attached through every bend.
export function Cable({ color, flip = false }: { color: string; flip?: boolean }) {
  return (
    <svg
      className="cable"
      viewBox="0 0 90 800"
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ '--cable': color, scale: flip ? '-1 1' : '1' } as CSSProperties}
    >
      {['base', 'band', 'thread', 'glint'].map((name) => (
        <path key={name} className={name} d="M45 -60 C-55 140 150 245 45 420 S70 710 45 860" />
      ))}
    </svg>
  );
}

export function Connection() {
  const root = useRef<HTMLElement>(null);
  const motion = useMotion();
  useEffect(() => {
    if(!motion) return;
    const el = root.current!;
    let raf = 0,
      previous = window.scrollY,
      energy = 0;
    function update() {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const p = clamp(-rect.top / Math.max(1, rect.height / 2));
      const delta = window.scrollY - previous;
      previous = window.scrollY;
      energy = Math.min(1, energy * 0.9 + Math.abs(delta) / 200);
      el.style.setProperty('--energy', String(energy));
      if (energy > 0.01) raf = requestAnimationFrame(update);
      el.style.setProperty('--spread', String(phase(p, 0.36, 0.92)));
      el.style.setProperty('--move', String(p));
      const index = clamp(p / 0.44) * 3;
      const step = Math.floor(index);
      el.style.setProperty('--reel', String(step + phase(index - step, 0.24, 0.82)));
    }
    const draw = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        draw();
        addEventListener('scroll', draw, { passive: true });
      } else removeEventListener('scroll', draw);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      removeEventListener('scroll', draw);
      cancelAnimationFrame(raf);
    };
  }, [motion]);
  return (
    <section className="connection" ref={root}>
      <div>
        <h2>
          From
          <br />
          Spark logs
        </h2>
        <div className="spool left">
          <Cable color="#606a30" />
          <Cable color="#a6c0da" flip />
        </div>
        <div className="model-roll">
          <div>
            {['raw_orders', 'orders', 'fct_order_items', 'mart_daily_revenue'].map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </div>
        <div className="spool right">
          <Cable color="#ef3214" />
          <Cable color="#e8ebd9" flip />
        </div>
        <h2>
          To SQL
          <br />
          lineage
        </h2>
        <article>
          <h2>
            What made
            <br />
            the job slow?
          </h2>
          <p>
            One task can hold up an entire Spark stage. Open an event log to see how long each task took, how much data it
            read and where it spilled to disk.
          </p>
          <p>
            Add the SQL or dbt manifest behind the run. PipeScope links the slow stage to the tables it builds, so you can
            see which downstream models depend on it.
          </p>
          <p>Everything runs in this tab. Your files stay on your device.</p>
        </article>
      </div>
    </section>
  );
}
