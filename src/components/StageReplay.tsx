import { useEffect, useRef, useState } from 'react';

/* Landing hero: stage 13 of the bundled nightly_orders_etl demo, replayed. Executor task bars race,
   one straggler keeps running (skew), the doctor pins its finding on it, then the tuned run replays
   with even bars. Every number is from the two sample event logs in public/sample. State derives
   from elapsed time; the loop pauses off-screen; reduced motion shows the diagnosed frame. */

const LOOP = 16;
const STRAGGLER = 7;
// Relative task lengths for the "before" lanes (median ≈ 1); the straggler runs off the scale.
const BEFORE = [1.1, 0.8, 1.3, 0.9, 1.2, 1.0, 0.7, 9.0, 1.1, 0.9, 1.4, 1.0];
const AFTER = [1.0, 0.9, 1.1, 1.0, 0.95, 1.05, 1.0, 1.25, 0.9, 1.1, 1.0, 0.95];
const T = { before: [0.3, 6.6], diag: 6.4, swap: 9.2, after: [9.6, 12.2] };

export default function StageReplay() {
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [t, setT] = useState(reduce ? 8 : 0);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduce) return;
    let raf = 0;
    let start = performance.now();
    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start = performance.now() - t * 1000;
    });
    if (root.current) io.observe(root.current);
    const tick = (now: number) => {
      if (visible) setT(((now - start) / 1000) % LOOP);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce]);

  const after = t >= T.swap;
  const [a, b] = after ? T.after : T.before;
  const lens = after ? AFTER : BEFORE;
  const maxLen = Math.max(...lens);
  const p = Math.max(0, Math.min(1, (t - a) / (b - a))); // share of the slowest lane finished
  const width = (i: number) => Math.min(lens[i], p * maxLen) / maxLen;
  const diagnosed = !after && t >= T.diag;
  const clock = after ? `${(p * 4.5).toFixed(1)} min` : `${(p * 20.4).toFixed(1)} min`;

  return (
    <div className={`stage-replay${after ? ' tuned' : ''}${t > LOOP - 0.6 ? ' fading' : ''}`} ref={root} role="img" aria-label="Spark stage 13 of the demo run: one straggler task causes skew; after tuning the tasks are even and the run drops from 20.4 to 4.5 minutes">
      <div className="sr-head">
        <span className="sr-title">nightly_orders_etl · stage {after ? 12 : 13} · {after ? 'after tuning' : 'before tuning'}</span>
        <span className="sr-clock">run time {clock}</span>
      </div>
      <div className="sr-lanes">
        {lens.map((_, i) => (
          <div key={i} className={`sr-lane${!after && i === STRAGGLER ? ' straggler' : ''}`}>
            <span className="sr-label">task {after ? 40 + i : 180 + i}</span>
            <span className="sr-track"><i style={{ transform: `scaleX(${width(i)})` }} /></span>
          </div>
        ))}
        {diagnosed && (
          <div className="sr-finding">
            <b>Skew in stage 13</b>
            <span>One task read 4.2 GB and ran 13.5 min; the median task read 26 MB in 3.4 s. 7.3 GB spilled to disk.</span>
            <em>Fix: salt the join key or enable AQE skew join.</em>
          </div>
        )}
        {after && p >= 1 && (
          <div className="sr-finding ok">
            <b>Tuned</b>
            <span>Even tasks, no spill. The whole run: 20.4 min → 4.5 min.</span>
          </div>
        )}
      </div>
      <span className="sr-note">Replayed from the two sample event logs bundled with the demo.</span>
    </div>
  );
}
