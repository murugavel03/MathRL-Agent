import React, { useState, useEffect, useRef, useMemo } from 'react';

// === Module-level constants (shared by visuals) ===
const WIN_PAYOFF = 10;
const LOSE_PAYOFF = -5;

// === Shared helpers ===
function drawArrow(ctx, x1, y1, x2, y2, color, width = 3, headLen = 12) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle - 0.4), y2 - headLen * Math.sin(angle - 0.4));
  ctx.lineTo(x2 - headLen * Math.cos(angle + 0.4), y2 - headLen * Math.sin(angle + 0.4));
  ctx.closePath();
  ctx.fill();
}

function Slider({ label, value, min, max, step, onChange, color = '#4f8ef7', format }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ fontSize: 12, color: 'var(--text-secondary)', minWidth: 96 }}>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(+e.target.value)}
        style={{ flex: 1, accentColor: color }} />
      <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--cyan)', minWidth: 48, textAlign: 'right' }}>
        {format ? format(value) : value}
      </span>
    </div>
  );
}

// ============================================================
// Eigen Visualizer — matrix transformation & eigenvectors
// ============================================================
const EIGEN_MATS = [
  { label: 'A = [2 1; 1 2]', m: [[2, 1], [1, 2]] },
  { label: 'A = [1.5 0; 0 0.5]', m: [[1.5, 0], [0, 0.5]] },
  { label: 'A = [0 −1; 1 0] (rotation)', m: [[0, -1], [1, 0]] },
];

export function EigenVisual() {
  const canvasRef = useRef(null);
  const [angle, setAngle] = useState(45);
  const [matIdx, setMatIdx] = useState(0);

  const m = EIGEN_MATS[matIdx].m;
  const { v, Av, lam, isEig, angleBetween } = useMemo(() => {
    const th = (angle * Math.PI) / 180;
    const vec = [Math.cos(th), Math.sin(th)];
    const avec = [m[0][0] * vec[0] + m[0][1] * vec[1], m[1][0] * vec[0] + m[1][1] * vec[1]];
    const lambda = (vec[0] * avec[0] + vec[1] * avec[1]) / (vec[0] * vec[0] + vec[1] * vec[1]);
    const res = Math.hypot(avec[0] - lambda * vec[0], avec[1] - lambda * vec[1]);
    const avMag = Math.hypot(avec[0], avec[1]);
    const cosAv = avMag > 1e-9 ? (vec[0] * avec[0] + vec[1] * avec[1]) / avMag : 1;
    const ang = (Math.acos(Math.max(-1, Math.min(1, cosAv))) * 180) / Math.PI;
    return { v: vec, Av: avec, lam: lambda, isEig: res < 0.03, angleBetween: ang };
  }, [angle, m]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const cx = W / 2, cy = H / 2, unit = 42;
    const toS = (x, y) => [cx + x * unit, cy - y * unit];
    const apply = (p) => [m[0][0] * p[0] + m[0][1] * p[1], m[1][0] * p[0] + m[1][1] * p[1]];

    ctx.clearRect(0, 0, W, H);

    // Original grid
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    for (let k = -2; k <= 2; k++) {
      let a = toS(k, -2.4), b = toS(k, 2.4);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      a = toS(-2.4, k); b = toS(2.4, k);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }

    // Transformed grid A·grid
    ctx.strokeStyle = 'rgba(124,58,237,0.4)';
    ctx.lineWidth = 1;
    for (let k = -2; k <= 2; k++) {
      let a = toS(...apply([k, -2.4])), b = toS(...apply([k, 2.4]));
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      a = toS(...apply([-2.4, k])); b = toS(...apply([2.4, k]));
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }

    // Eigenvector directions (green, dashed)
    const eigs = [];
    {
      const [a, b, c, d] = [m[0][0], m[0][1], m[1][0], m[1][1]];
      const tr = a + d, det = a * d - b * c;
      const disc = tr * tr - 4 * det;
      if (disc >= 0) {
        const s = Math.sqrt(disc);
        [(-tr + s) / 2, (-tr - s) / 2].forEach(l => {
          let ev;
          if (Math.abs(b) > 1e-9) ev = [l - d, b];
          else if (Math.abs(c) > 1e-9) ev = [l - a, c];
          else ev = Math.abs(a - l) < Math.abs(d - l) ? [1, 0] : [0, 1];
          const n = Math.hypot(ev[0], ev[1]) || 1;
          eigs.push({ dir: [ev[0] / n, ev[1] / n], l });
        });
      }
    }
    ctx.setLineDash([6, 5]);
    eigs.forEach(({ dir, l }) => {
      const p1 = toS(-2.2 * dir[0], -2.2 * dir[1]);
      const p2 = toS(2.2 * dir[0], 2.2 * dir[1]);
      ctx.strokeStyle = 'rgba(16,185,129,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
      const tip = toS(1.9 * dir[0], 1.9 * dir[1]);
      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.fillText(`λ=${l}`, tip[0] + 6, tip[1] - 6);
    });
    ctx.setLineDash([]);

    // Vector v (blue)
    const vp = toS(2 * v[0], 2 * v[1]);
    drawArrow(ctx, cx, cy, vp[0], vp[1], '#4f8ef7', 3);
    ctx.fillStyle = '#7db4ff'; ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText('v', vp[0] + 8, vp[1] - 8);

    // Av (orange)
    const avp = toS(2 * Av[0], 2 * Av[1]);
    drawArrow(ctx, cx, cy, avp[0], avp[1], '#f97316', 3);
    ctx.fillStyle = '#f97316';
    ctx.fillText('Av', avp[0] + 8, avp[1] - 8);

    // Matrix label
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.fillText(EIGEN_MATS[matIdx].label, 10, 18);
    ctx.fillText(`θ = ${angle}°`, 10, 34);
  }, [angle, matIdx, m, v, Av]);

  return (
    <div>
      <canvas ref={canvasRef} width={400} height={250}
        style={{ display: 'block', width: '100%', borderRadius: 10, border: '1px solid rgba(124,58,237,0.2)', background: 'rgba(5,8,15,0.5)' }} />
      <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
        {EIGEN_MATS.map((mm, i) => (
          <button key={i} onClick={() => setMatIdx(i)}
            style={{ padding: '5px 10px', borderRadius: 8, fontSize: 11, cursor: 'pointer', fontFamily: 'var(--font-mono)',
              border: `1px solid ${matIdx === i ? '#7c3aed' : 'rgba(255,255,255,0.1)'}`,
              background: matIdx === i ? 'rgba(124,58,237,0.18)' : 'transparent',
              color: matIdx === i ? '#a78bfa' : 'var(--text-secondary)' }}>
            {mm.label}
          </button>
        ))}
      </div>
      <div style={{ marginTop: 10 }}>
        <Slider label="Vector angle θ" value={angle} min={0} max={360} step={1} color="#7c3aed" format={v => `${v}°`} onChange={setAngle} />
      </div>
      <div style={{ marginTop: 10, padding: '10px 14px', borderRadius: 10, fontSize: 12, lineHeight: 1.6,
        background: isEig ? 'rgba(16,185,129,0.08)' : 'rgba(79,142,247,0.06)',
        border: `1px solid ${isEig ? 'rgba(16,185,129,0.35)' : 'rgba(79,142,247,0.15)'}` }}>
        {isEig ? (
          <span style={{ color: '#34d399' }}>✓ Eigenvector! Av = <strong>{lam.toFixed(2)}</strong>v — direction unchanged, scaled by λ = {lam.toFixed(2)}.</span>
        ) : (
          <span style={{ color: 'var(--text-secondary)' }}>
            ∠(v, Av) = <strong style={{ color: 'var(--cyan)' }}>{angleBetween.toFixed(1)}°</strong> — v is not an eigenvector (it rotated).
            {matIdx === 2 && ' Rotation matrices have no real eigenvectors.'}
          </span>
        )}
      </div>
    </div>
  );
}

// ============================================================
// Dot Product & Cosine Similarity Visualizer
// ============================================================
export function DotProductVisual() {
  const canvasRef = useRef(null);
  const [deg, setDeg] = useState(60);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const ox = 150, oy = 165, R = 120;
    const theta = (deg * Math.PI) / 180;
    const cos = Math.cos(theta), sin = Math.sin(theta);

    ctx.clearRect(0, 0, W, H);

    // Axes
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(20, oy); ctx.lineTo(W - 15, oy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ox, 20); ctx.lineTo(ox, H - 12); ctx.stroke();

    const bx = ox + R * cos, by = oy - R * sin;
    const projX = ox + R * cos; // projection of b onto a (a is along +x)

    // Projection dashed line
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(16,185,129,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(projX, oy); ctx.stroke();
    ctx.setLineDash([]);

    // Projection vector onto a (green)
    if (Math.abs(cos) > 0.02) {
      drawArrow(ctx, ox, oy, projX, oy, '#10b981', 4, 10);
    }

    // Theta arc
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(ox, oy, 46, -theta, 0); ctx.stroke();
    const midA = -theta / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText(`${deg}°`, ox + 56 * Math.cos(midA) - 10, oy + 56 * Math.sin(midA) + 4);

    // Vector a (blue)
    drawArrow(ctx, ox, oy, ox + R, oy, '#4f8ef7', 3);
    ctx.fillStyle = '#7db4ff'; ctx.font = 'bold 14px Inter, sans-serif';
    ctx.fillText('a', ox + R + 10, oy + 5);

    // Vector b (purple)
    drawArrow(ctx, ox, oy, bx, by, '#7c3aed', 3);
    ctx.fillStyle = '#a78bfa';
    ctx.fillText('b', bx + 8, by - 8);

    // Readout
    const dot = cos;
    const dotColor = dot > 0.02 ? '#34d399' : dot < -0.02 ? '#f87171' : '#fbbf24';
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.fillText('|a| = 1, |b| = 1', 10, 18);
    ctx.fillStyle = dotColor;
    ctx.font = 'bold 13px JetBrains Mono, monospace';
    ctx.fillText(`a·b = cos(${deg}°) = ${dot.toFixed(3)}`, 10, 36);

    // Labels
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = '10px Inter, sans-serif';
    ctx.fillText('projection of b onto a', Math.max(projX - 70, 10), oy + 18);
  }, [deg]);

  const cos = Math.cos((deg * Math.PI) / 180);
  const verdict = cos > 0.02
    ? { text: `Positive — vectors point in similar directions (cos θ = ${cos.toFixed(3)})`, color: '#34d399' }
    : cos < -0.02
      ? { text: `Negative — vectors point in opposite directions (cos θ = ${cos.toFixed(3)})`, color: '#f87171' }
      : { text: '≈ 0 — vectors are orthogonal! a·b = 0', color: '#fbbf24' };

  return (
    <div>
      <canvas ref={canvasRef} width={400} height={230}
        style={{ display: 'block', width: '100%', borderRadius: 10, border: '1px solid rgba(16,185,129,0.2)', background: 'rgba(5,8,15,0.5)' }} />
      <div style={{ marginTop: 10 }}>
        <Slider label="Angle θ" value={deg} min={0} max={180} step={1} color="#7c3aed" format={v => `${v}°`} onChange={setDeg} />
      </div>
      <div style={{ marginTop: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
          <span>cos θ = −1 (opposite)</span>
          <span>cos θ = +1 (same dir)</span>
        </div>
        <div style={{ position: 'relative', height: 10, borderRadius: 999, background: 'linear-gradient(90deg,#ef4444,#fbbf24,#10b981)' }}>
          <div style={{ position: 'absolute', left: `${((cos + 1) / 2) * 100}%`, top: -3, width: 16, height: 16, borderRadius: '50%',
            background: 'white', border: '2px solid #0a0f1e', transform: 'translateX(-50%)', boxShadow: '0 0 8px rgba(255,255,255,0.6)' }} />
        </div>
        <div style={{ marginTop: 8, fontSize: 12, color: verdict.color, fontWeight: 600 }}>{verdict.text}</div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.5 }}>
          Cosine similarity = a·b / (|a||b|) — used in NLP embeddings & attention to measure semantic closeness.
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Derivative Visualizer — tangent line & slope
// ============================================================
export function DerivativeVisual() {
  const canvasRef = useRef(null);
  const [x, setX] = useState(1.5);
  const [playing, setPlaying] = useState(true);
  const tRef = useRef(0);

  const f = vx => 0.15 * vx * vx * vx - vx;
  const df = vx => 0.45 * vx * vx - 1;

  useEffect(() => {
    if (!playing) return undefined;
    let animFrame;
    const tick = () => {
      tRef.current += 0.014;
      setX(2.6 * Math.sin(tRef.current));
      animFrame = requestAnimationFrame(tick);
    };
    animFrame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animFrame);
  }, [playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const toSX = vx => 40 + ((vx + 3) / 6) * (W - 60);
    const toSY = vy => H / 2 - (vy / 1.45) * (H / 2 - 26);

    ctx.clearRect(0, 0, W, H);

    // Axes
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(20, toSY(0)); ctx.lineTo(W - 12, toSY(0)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(toSX(0), 14); ctx.lineTo(toSX(0), H - 14); ctx.stroke();

    // Curve
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, '#7c3aed'); grad.addColorStop(0.5, '#4f8ef7'); grad.addColorStop(1, '#22d3ee');
    ctx.strokeStyle = grad; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let vx = -3; vx <= 3; vx += 0.03) {
      const sx = toSX(vx), sy = toSY(f(vx));
      if (vx === -3) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    const slope = df(x);
    const px = toSX(x), py = toSY(f(x));

    // Tangent line
    const x1 = x - 1.5, x2 = x + 1.5;
    ctx.strokeStyle = '#ec4899'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toSX(x1), toSY(f(x) + slope * (x1 - x)));
    ctx.lineTo(toSX(x2), toSY(f(x) + slope * (x2 - x)));
    ctx.stroke();

    // Slope triangle (Δx = 1)
    const tx = toSX(x + 1), ty = toSY(f(x) + slope);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, py); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx, py); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '10px Inter, sans-serif';
    ctx.fillText('Δx = 1', (px + tx) / 2 - 16, py - 6);
    ctx.fillText(`Δy = ${slope.toFixed(2)}`, tx + 5, (py + ty) / 2);

    // Point
    const ball = ctx.createRadialGradient(px, py, 0, px, py, 14);
    ball.addColorStop(0, '#fff'); ball.addColorStop(0.4, '#f97316'); ball.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.fillStyle = ball;
    ctx.beginPath(); ctx.arc(px, py, 14, 0, Math.PI * 2); ctx.fill();

    // Readouts
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = '11px JetBrains Mono, monospace';
    ctx.fillText(`x = ${x.toFixed(2)}`, 10, 18);
    ctx.fillText(`f(x) = ${f(x).toFixed(3)}`, 10, 34);
    const slopeColor = Math.abs(slope) < 0.06 ? '#fbbf24' : slope > 0 ? '#34d399' : '#f87171';
    ctx.fillStyle = slopeColor;
    ctx.fillText(`f′(x) = ${slope.toFixed(3)}`, 10, 50);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '10px Inter, sans-serif';
    ctx.fillText('f(x) = 0.15x³ − x', 10, H - 10);
  }, [x]);

  const slope = df(x);
  const state = Math.abs(slope) < 0.06 ? 'critical point — flat tangent (local min/max!)'
    : slope > 0 ? 'function increasing here' : 'function decreasing here';

  return (
    <div>
      <canvas ref={canvasRef} width={400} height={220}
        style={{ display: 'block', width: '100%', borderRadius: 10, border: '1px solid rgba(236,72,153,0.2)', background: 'rgba(5,8,15,0.5)' }} />
      <div style={{ marginTop: 10, display: 'flex', gap: 12, alignItems: 'center' }}>
        <button onClick={() => setPlaying(p => !p)}
          style={{ padding: '6px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
            border: '1px solid rgba(236,72,153,0.4)', background: playing ? 'rgba(236,72,153,0.15)' : 'rgba(236,72,153,0.06)',
            color: '#f472b6' }}>
          {playing ? '⏸ Pause' : '▶ Play'}
        </button>
        <div style={{ flex: 1 }}>
          <Slider label="Position x" value={x} min={-2.9} max={2.9} step={0.01} color="#ec4899"
            onChange={vx => { setPlaying(false); setX(vx); }} format={v => v.toFixed(2)} />
        </div>
      </div>
      <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
        Tangent slope = derivative:{' '}
        <strong style={{ color: Math.abs(slope) < 0.06 ? '#fbbf24' : slope > 0 ? '#34d399' : '#f87171' }}>
          f′({x.toFixed(2)}) = {slope.toFixed(3)}
        </strong> — {state}.
      </div>
    </div>
  );
}

// ============================================================
// Backpropagation Visualizer — forward & backward passes
// ============================================================
export function BackpropVisual() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    let animFrame, t = 0;

    const layers = [2, 3, 2];
    const layerX = [70, 210, 350];
    const nodes = layers.map((n, li) =>
      Array.from({ length: n }, (_, ni) => ({
        x: layerX[li],
        y: H / 2 + (ni - (n - 1) / 2) * 66,
      }))
    );

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const cycle = t % 320;
      const forward = cycle < 160;

      // Edges
      const edges = [];
      for (let li = 0; li < nodes.length - 1; li++) {
        for (const src of nodes[li]) for (const dst of nodes[li + 1]) edges.push({ src, dst });
      }
      edges.forEach(({ src, dst }, i) => {
        ctx.strokeStyle = 'rgba(255,255,255,0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(src.x, src.y); ctx.lineTo(dst.x, dst.y); ctx.stroke();

        // Traveling pulse
        const u = ((t * 0.018) + i * 0.09) % 1;
        for (let k = 0; k < 3; k++) {
          const uu = Math.max(0, u - k * 0.06);
          const px = forward ? src.x + (dst.x - src.x) * uu : dst.x - (dst.x - src.x) * uu;
          const py = forward ? src.y + (dst.y - src.y) * uu : dst.y - (dst.y - src.y) * uu;
          const alpha = (1 - k * 0.3) * 0.9;
          const color = forward ? `rgba(34,211,238,${alpha})` : `rgba(236,72,153,${alpha})`;
          ctx.fillStyle = color;
          ctx.beginPath(); ctx.arc(px, py, 3.5 - k * 0.8, 0, Math.PI * 2); ctx.fill();
        }
      });

      // Nodes
      nodes.forEach((layer, li) => {
        layer.forEach((node, ni) => {
          const pulse = (Math.sin(t * 0.07 + li * 1.4 + ni) + 1) / 2;
          const r = 12 + pulse * 3;
          const color = forward ? '#22d3ee' : '#ec4899';
          const grd = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, r * 1.8);
          grd.addColorStop(0, 'rgba(255,255,255,0.9)');
          grd.addColorStop(0.35, color);
          grd.addColorStop(1, color + '00');
          ctx.fillStyle = grd;
          ctx.beginPath(); ctx.arc(node.x, node.y, r * 1.6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0a0f1e';
          ctx.strokeStyle = color; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(node.x, node.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
      });

      // Phase label
      ctx.font = 'bold 13px Inter, sans-serif';
      ctx.fillStyle = forward ? '#22d3ee' : '#ec4899';
      ctx.fillText(forward ? '▸ FORWARD PASS — activations flow →' : '◂ BACKWARD PASS — gradients flow ←', 12, 22);

      // Chain rule boxes
      const boxes = ['∂L/∂a', '∂a/∂z', '∂z/∂w'];
      const activeBox = forward ? -1 : Math.floor((cycle - 160) / 54);
      const bw = 78, bh = 26, gap = 30;
      const totalW = boxes.length * bw + (boxes.length - 1) * gap;
      const startX = (W - totalW) / 2;
      boxes.forEach((label, i) => {
        const bx = startX + i * (bw + gap);
        const active = i === activeBox;
        ctx.fillStyle = active ? 'rgba(236,72,153,0.2)' : 'rgba(255,255,255,0.04)';
        ctx.strokeStyle = active ? '#ec4899' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = active ? 2 : 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, H - 44, bw, bh, 7); else ctx.rect(bx, H - 44, bw, bh);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = active ? '#f9a8d4' : 'rgba(255,255,255,0.5)';
        ctx.font = `${active ? 'bold ' : ''}12px JetBrains Mono, monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(label, bx + bw / 2, H - 26);
        ctx.textAlign = 'left';
        if (i < boxes.length - 1) {
          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          ctx.fillText('·', bx + bw + gap / 2 - 3, H - 26);
        }
      });

      t++;
      animFrame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(animFrame);
  }, []);

  return (
    <div>
      <canvas ref={canvasRef} width={420} height={240}
        style={{ display: 'block', width: '100%', borderRadius: 10, border: '1px solid rgba(34,211,238,0.2)', background: 'rgba(5,8,15,0.5)' }} />
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.6 }}>
        Backpropagation IS the chain rule: gradients are multiplied layer-by-layer from the loss back to the weights.
        Watch <span style={{ color: '#ec4899' }}>pink gradients</span> travel backwards while each chain-rule term lights up.
      </div>
    </div>
  );
}

// ============================================================
// Sampling Distribution Visualizer — live histogram
// ============================================================
const gaussSample = (mean, sd) => {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

export function DistributionVisual() {
  const canvasRef = useRef(null);
  const [samples, setSamples] = useState(() =>
    Array.from({ length: 12 }, () => Math.min(97, Math.max(3, gaussSample(50, 10))))
  );

  const n = samples.length;
  const mean = n ? samples.reduce((s, x) => s + x, 0) / n : 0;
  const variance = n > 1 ? samples.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1) : 0;
  const sd = Math.sqrt(variance);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const padL = 34, padR = 12, padT = 12, padB = 26;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const baseY = padT + plotH;
    const NBINS = 10;
    const binW = plotW / NBINS;

    ctx.clearRect(0, 0, W, H);

    const counts = Array(NBINS).fill(0);
    samples.forEach(x => {
      const b = Math.min(NBINS - 1, Math.max(0, Math.floor(x / 10)));
      counts[b]++;
    });
    const pdf = x => (1 / (10 * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * ((x - 50) / 10) ** 2);
    const expected = counts.map((_, i) => n * pdf(i * 10 + 5) * 10);
    const maxVal = Math.max(1, ...counts, ...expected);
    const yScale = plotH / (maxVal * 1.15);

    // ±1σ band around sample mean
    if (n) {
      const x1 = padL + ((mean - sd) / 100) * plotW;
      const x2 = padL + ((mean + sd) / 100) * plotW;
      ctx.fillStyle = 'rgba(16,185,129,0.10)';
      ctx.fillRect(x1, padT, x2 - x1, plotH);
    }

    // Histogram bars
    counts.forEach((c, i) => {
      const h = c * yScale;
      const x = padL + i * binW;
      const grad = ctx.createLinearGradient(0, baseY - h, 0, baseY);
      grad.addColorStop(0, 'rgba(79,142,247,0.9)');
      grad.addColorStop(1, 'rgba(79,142,247,0.35)');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 1.5, baseY - h, binW - 3, h);
      ctx.strokeStyle = 'rgba(125,180,255,0.7)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1.5, baseY - h, binW - 3, h);
    });

    // Expected N(50,10) curve
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    for (let i = 0; i <= NBINS; i++) {
      const xVal = i * 10;
      const y = baseY - n * pdf(xVal) * 10 * yScale;
      const sx = padL + (xVal / 100) * plotW;
      if (i === 0) ctx.moveTo(sx, y); else ctx.lineTo(sx, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Mean line
    if (n) {
      const mx = padL + (mean / 100) * plotW;
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(mx, padT); ctx.lineTo(mx, baseY); ctx.stroke();
      ctx.fillStyle = '#f97316'; ctx.font = 'bold 11px Inter, sans-serif';
      ctx.fillText(`x̄=${mean.toFixed(1)}`, Math.min(mx + 5, W - 60), padT + 12);
    }

    // Axis
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, baseY); ctx.lineTo(W - padR, baseY); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    for (let t = 0; t <= 100; t += 20) {
      const sx = padL + (t / 100) * plotW;
      ctx.fillText(t, sx, H - 8);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillText('count', 4, padT + 10);
  }, [samples, n, mean, sd]);

  return (
    <div>
      <canvas ref={canvasRef} width={400} height={210}
        style={{ display: 'block', width: '100%', borderRadius: 10, border: '1px solid rgba(79,142,247,0.2)', background: 'rgba(5,8,15,0.5)' }} />
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" style={{ padding: '7px 14px', fontSize: 12 }}
          onClick={() => setSamples(prev => [...prev, ...Array.from({ length: 20 }, () => Math.min(97, Math.max(3, gaussSample(50, 10))))])}>
          🎲 Draw 20 samples
        </button>
        <button className="btn btn-glass" style={{ padding: '7px 14px', fontSize: 12 }}
          onClick={() => setSamples(Array.from({ length: 12 }, () => Math.min(97, Math.max(3, gaussSample(50, 10)))))}>
          ↺ Reset
        </button>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', alignSelf: 'center' }}>
          dashed = population N(50, 10)
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 10 }}>
        {[
          { label: 'n', val: n, color: '#4f8ef7' },
          { label: 'mean x̄', val: mean.toFixed(1), color: '#f97316' },
          { label: 'variance s²', val: variance.toFixed(1), color: '#7c3aed' },
          { label: 'std dev s', val: sd.toFixed(1), color: '#10b981' },
        ].map(({ label, val, color }) => (
          <div key={label} style={{ background: `${color}10`, border: `1px solid ${color}30`, borderRadius: 8, padding: '8px 6px', textAlign: 'center' }}>
            <div style={{ fontSize: 15, fontWeight: 800, color, fontFamily: 'var(--font-mono)' }}>{val}</div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{label}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.5 }}>
        As n grows, the sample histogram converges to the population curve — the heart of the Central Limit Theorem.
      </div>
    </div>
  );
}

// ============================================================
// MLE Visualizer — fit a Gaussian, watch log-likelihood
// ============================================================
const MLE_DATA = [1.6, 2.3, 2.7, 3.1, 3.2, 3.4, 3.5, 3.7, 3.9, 4.1, 4.4, 4.9, 5.3, 2.9];
const MLE_SIGMA = 1.1;
const MLE_MU_HAT = MLE_DATA.reduce((s, x) => s + x, 0) / MLE_DATA.length; // 3.5

export function MLEVisual() {
  const canvasRef = useRef(null);
  const [mu, setMu] = useState(1.5);
  const [animating, setAnimating] = useState(false);

  const logLikelihood = m =>
    -MLE_DATA.reduce((s, x) => s + (x - m) ** 2, 0) / (2 * MLE_SIGMA * MLE_SIGMA);

  useEffect(() => {
    if (!animating) return undefined;
    const id = setInterval(() => {
      setMu(prev => {
        const next = prev + (MLE_MU_HAT - prev) * 0.14;
        if (Math.abs(next - MLE_MU_HAT) < 0.02) {
          setAnimating(false);
          return MLE_MU_HAT;
        }
        return next;
      });
    }, 25);
    return () => clearInterval(id);
  }, [animating]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const padL = 34, padR = 14;
    const plotW = W - padL - padR;

    ctx.clearRect(0, 0, W, H);
    const toSX = val => padL + (val / 7) * plotW;

    // ---- Panel A: data + model ----
    const baseA = 152, topA = 14;
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText('Data (bars) + model N(μ, σ=1.1) (curve)', padL, 12);

    const NB = 14, bw = plotW / NB;
    const counts = Array(NB).fill(0);
    MLE_DATA.forEach(x => counts[Math.min(NB - 1, Math.floor(x / 0.5))]++);
    const maxC = Math.max(...counts, 1);
    counts.forEach((c, i) => {
      const h = (c / maxC) * (baseA - topA - 8);
      ctx.fillStyle = 'rgba(79,142,247,0.55)';
      ctx.fillRect(toSX(i * 0.5) + 1, baseA - h, bw - 2, h);
      ctx.strokeStyle = 'rgba(125,180,255,0.8)'; ctx.lineWidth = 1;
      ctx.strokeRect(toSX(i * 0.5) + 1, baseA - h, bw - 2, h);
    });

    // Gaussian curve
    const pdf = x => Math.exp(-0.5 * ((x - mu) / MLE_SIGMA) ** 2) / (MLE_SIGMA * Math.sqrt(2 * Math.PI));
    ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x <= 7; x += 0.04) {
      const sx = toSX(x), sy = baseA - pdf(x) * 350;
      if (x === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Current μ marker
    const mux = toSX(mu);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(249,115,22,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(mux, topA); ctx.lineTo(mux, baseA); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f97316'; ctx.font = 'bold 11px JetBrains Mono, monospace';
    ctx.fillText(`μ=${mu.toFixed(2)}`, Math.min(mux + 5, W - 60), topA + 12);

    // Axis A
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, baseA); ctx.lineTo(W - padR, baseA); ctx.stroke();

    // ---- Panel B: log-likelihood ----
    const topB = 196, baseB = 284;
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText('Log-likelihood L(μ) — maximize to find MLE', padL, topB - 8);

    const pts = [];
    let lMin = Infinity, lMax = -Infinity;
    for (let m = 0; m <= 7.001; m += 0.05) {
      const L = logLikelihood(m);
      pts.push([m, L]);
      if (L < lMin) lMin = L;
      if (L > lMax) lMax = L;
    }
    const range = lMax - lMin || 1;
    ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    pts.forEach(([m, L], i) => {
      const sx = toSX(m), sy = baseB - ((L - lMin) / range) * (baseB - topB - 6);
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    });
    ctx.stroke();

    // MLE star
    const starX = toSX(MLE_MU_HAT);
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 14px Inter, sans-serif';
    ctx.fillText('★', starX - 6, topB + 6);
    ctx.font = '10px Inter, sans-serif';
    ctx.fillText(`μ̂ = x̄ = ${MLE_MU_HAT}`, starX + 10, topB + 6);

    // Current μ dot on curve
    const curL = logLikelihood(mu);
    const curY = baseB - ((curL - lMin) / range) * (baseB - topB - 6);
    ctx.strokeStyle = 'rgba(249,115,22,0.6)'; ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(toSX(mu), baseB); ctx.lineTo(toSX(mu), curY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(toSX(mu), curY, 5, 0, Math.PI * 2); ctx.fill();

    // Axis B
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, baseB); ctx.lineTo(W - padR, baseB); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    for (let m = 0; m <= 7; m++) ctx.fillText(m, toSX(m), H - 4);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillText('μ', W - padR + 2, baseB + 4);
  }, [mu]);

  return (
    <div>
      <canvas ref={canvasRef} width={400} height={300}
        style={{ display: 'block', width: '100%', borderRadius: 10, border: '1px solid rgba(249,115,22,0.25)', background: 'rgba(5,8,15,0.5)' }} />
      <div style={{ marginTop: 10 }}>
        <Slider label="Model mean μ" value={mu} min={0} max={7} step={0.05} color="#f97316"
          onChange={v => { setAnimating(false); setMu(v); }} format={v => v.toFixed(2)} />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn btn-primary" style={{ padding: '7px 14px', fontSize: 12 }}
          onClick={() => setAnimating(true)}>
          🎯 Find MLE
        </button>
        <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--cyan)' }}>
          L(μ) = {logLikelihood(mu).toFixed(2)}
        </span>
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          max at μ̂ = {MLE_MU_HAT} = x̄
        </span>
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.5 }}>
        MLE picks the μ that makes the observed data most probable — training with cross-entropy loss IS this, in disguise.
      </div>
    </div>
  );
}

// ============================================================
// Expected Value Visualizer — bars + law of large numbers
// ============================================================
export function ExpectationVisual() {
  const canvasRef = useRef(null);
  const [p, setP] = useState(0.5);
  const [trials, setTrials] = useState([]);

  const EV = p * WIN_PAYOFF + (1 - p) * LOSE_PAYOFF;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // ---- Left: distribution ----
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText('Payoff distribution', 14, 18);

    const baseY = 168, maxH = 110;
    const xLose = 60, xWin = 150, barW = 52;

    const hLose = (1 - p) * maxH, hWin = p * maxH;
    ctx.fillStyle = 'rgba(239,68,68,0.55)';
    ctx.fillRect(xLose - barW / 2, baseY - hLose, barW, hLose);
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.5;
    ctx.strokeRect(xLose - barW / 2, baseY - hLose, barW, hLose);
    ctx.fillStyle = 'rgba(16,185,129,0.55)';
    ctx.fillRect(xWin - barW / 2, baseY - hWin, barW, hWin);
    ctx.strokeStyle = '#10b981';
    ctx.strokeRect(xWin - barW / 2, baseY - hWin, barW, hWin);

    ctx.textAlign = 'center';
    ctx.font = 'bold 11px JetBrains Mono, monospace';
    ctx.fillStyle = '#f87171';
    ctx.fillText(`${((1 - p) * 100).toFixed(0)}%`, xLose, baseY - hLose - 16);
    ctx.fillStyle = '#34d399';
    ctx.fillText(`${(p * 100).toFixed(0)}%`, xWin, baseY - hWin - 16);
    ctx.font = '12px Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('−5', xLose, baseY - hLose - 4);
    ctx.fillText('+10', xWin, baseY - hWin - 4);

    // Number line
    const nlY = baseY + 26;
    const xOf = v => xLose + ((v - LOSE_PAYOFF) / (WIN_PAYOFF - LOSE_PAYOFF)) * (xWin - xLose);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(30, nlY); ctx.lineTo(185, nlY); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '10px Inter, sans-serif';
    ctx.fillText('−5', xOf(LOSE_PAYOFF), nlY + 14);
    ctx.fillText('0', xOf(0), nlY + 14);
    ctx.fillText('+10', xOf(WIN_PAYOFF), nlY + 14);

    // E[X] diamond
    const ex = xOf(EV);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(ex, nlY - 8); ctx.lineTo(ex + 7, nlY); ctx.lineTo(ex, nlY + 8); ctx.lineTo(ex - 7, nlY);
    ctx.closePath(); ctx.fill();
    ctx.font = 'bold 11px JetBrains Mono, monospace';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`E=${EV.toFixed(2)}`, ex, nlY - 14);

    ctx.textAlign = 'left';
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText(`(-5)(1-p) + (10)(p)`, 14, H - 24);
    ctx.fillText(`= ${EV.toFixed(2)}`, 14, H - 10);

    // ---- Right: running average ----
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText('Running average (law of large numbers)', 225, 18);

    const rx0 = 235, rx1 = W - 14, ry0 = 36, ry1 = 176;
    const yOf = v => ry1 - ((v - LOSE_PAYOFF) / (WIN_PAYOFF - LOSE_PAYOFF)) * (ry1 - ry0);

    // grid
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1;
    [LOSE_PAYOFF, 0, WIN_PAYOFF].forEach(v => {
      ctx.beginPath(); ctx.moveTo(rx0, yOf(v)); ctx.lineTo(rx1, yOf(v)); ctx.stroke();
    });

    // E line
    ctx.strokeStyle = 'rgba(251,191,36,0.7)'; ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(rx0, yOf(EV)); ctx.lineTo(rx1, yOf(EV)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fbbf24'; ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('E[X]', rx1, yOf(EV) - 5);
    ctx.textAlign = 'left';

    if (trials.length > 0) {
      let run = 0;
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2;
      ctx.beginPath();
      trials.forEach((o, i) => {
        run += o;
        const avg = run / (i + 1);
        const sx = rx0 + (i / Math.max(1, trials.length - 1)) * (rx1 - rx0);
        const sy = yOf(avg);
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
      const finalAvg = run / trials.length;
      const fx = rx1, fy = yOf(finalAvg);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath(); ctx.arc(fx - 3, fy, 4, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 10px JetBrains Mono, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`avg=${finalAvg.toFixed(2)}`, fx - 8, fy - 8);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Press Simulate 🎲', (rx0 + rx1) / 2, (ry0 + ry1) / 2);
      ctx.textAlign = 'left';
    }

    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '10px JetBrains Mono, monospace';
    ctx.fillText(`n=${trials.length}`, 225, H - 10);
  }, [p, trials, EV]);

  const simulate = () => {
    setTrials(prev => [...prev, ...Array.from({ length: 50 }, () => (Math.random() < p ? WIN_PAYOFF : LOSE_PAYOFF))]);
  };

  const finalAvg = trials.length ? trials.reduce((s, x) => s + x, 0) / trials.length : null;

  return (
    <div>
      <canvas ref={canvasRef} width={420} height={240}
        style={{ display: 'block', width: '100%', borderRadius: 10, border: '1px solid rgba(251,191,36,0.2)', background: 'rgba(5,8,15,0.5)' }} />
      <div style={{ marginTop: 10 }}>
        <Slider label="P(win) = p" value={p} min={0.05} max={0.95} step={0.01} color="#fbbf24"
          onChange={v => { setP(v); setTrials([]); }} format={v => `${(v * 100).toFixed(0)}%`} />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" style={{ padding: '7px 14px', fontSize: 12 }} onClick={simulate}>
          🎲 Simulate 50 trials
        </button>
        <button className="btn btn-glass" style={{ padding: '7px 14px', fontSize: 12 }} onClick={() => setTrials([])}>
          ↺ Reset
        </button>
        <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--cyan)', alignSelf: 'center' }}>
          E[X] = {EV.toFixed(2)} {finalAvg !== null && `· avg after ${trials.length} = ${finalAvg.toFixed(2)}`}
        </span>
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.5 }}>
        The running average converges to E[X] as trials grow — in RL, the agent maximizes exactly this expected return.
      </div>
    </div>
  );
}

// ============================================================
// Loss Landscape Visualizer — 2D contour + gradient descent
// ============================================================
const LAND_F = (x, y) => (x * x) / 8 + (y * y) / 6 + 0.7 * Math.sin(1.5 * x) * Math.sin(1.5 * y);
const LAND_G = (x, y) => [
  x / 4 + 1.05 * Math.cos(1.5 * x) * Math.sin(1.5 * y),
  y / 3 + 1.05 * Math.sin(1.5 * x) * Math.cos(1.5 * y),
];

function landscapeColor(t) {
  const stops = [
    [11, 29, 79], [29, 78, 216], [34, 211, 238], [250, 204, 21], [239, 68, 68],
  ];
  const tt = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(tt));
  const f = tt - i;
  const a = stops[i], b = stops[i + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
}

export function LossLandscapeVisual() {
  const canvasRef = useRef(null);
  const [lr, setLr] = useState(0.15);
  const [readout, setReadout] = useState({ step: 0, j: 0 });
  const bgRef = useRef(null);
  const posRef = useRef([3.4, 2.6]);
  const pathRef = useRef([]);
  const stepRef = useRef(0);
  const pauseRef = useRef(0);
  const resetRef = useRef(() => {});

  const reset = () => {
    posRef.current = [3.4, 2.6];
    pathRef.current = [];
    stepRef.current = 0;
    pauseRef.current = 0;
    setReadout({ step: 0, j: LAND_F(3.4, 2.6) });
  };

  // Build contour background once
  useEffect(() => {
    const W = 420, H = 260, cell = 4;
    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const octx = off.getContext('2d');
    const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
    const vals = [];
    let min = Infinity, max = -Infinity;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = -4 + ((i + 0.5) / cols) * 8;
        const y = 3 - ((j + 0.5) / rows) * 6;
        const v = LAND_F(x, y);
        vals.push(v);
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    const BANDS = 14;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const raw = (vals[j * cols + i] - min) / (max - min || 1);
        const t = Math.floor(raw * BANDS) / (BANDS - 1);
        const [r, g, b] = landscapeColor(t);
        octx.fillStyle = `rgb(${r},${g},${b})`;
        octx.fillRect(i * cell, j * cell, cell, cell);
      }
    }
    bgRef.current = off;
  }, []);

  useEffect(() => {
    resetRef.current = reset;
  });

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    let animFrame, frame = 0;

    const toSX = x => ((x + 4) / 8) * W;
    const toSY = y => ((3 - y) / 6) * H;

    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      if (bgRef.current) ctx.drawImage(bgRef.current, 0, 0);

      // Update descent every 5 frames
      if (pauseRef.current > 0) {
        pauseRef.current -= 1;
        if (pauseRef.current === 0) resetRef.current();
      } else if (stepRef.current < 200) {
        if (frame % 5 === 0) {
          const [x, y] = posRef.current;
          const [gx, gy] = LAND_G(x, y);
          const nx = x - lr * gx;
          const ny = y - lr * gy;
          if (Number.isFinite(nx) && Number.isFinite(ny)) {
            posRef.current = [
              Math.max(-4, Math.min(4, nx)),
              Math.max(-3, Math.min(3, ny)),
            ];
            pathRef.current.push(posRef.current);
            stepRef.current += 1;
          }
          const mag = Math.hypot(...LAND_G(posRef.current[0], posRef.current[1]));
          if (mag < 0.02 || stepRef.current >= 200) pauseRef.current = 45;
          if (frame % 30 === 0) {
            setReadout({ step: stepRef.current, j: LAND_F(posRef.current[0], posRef.current[1]) });
          }
        }
      }

      // Path
      const path = pathRef.current;
      if (path.length > 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(255,255,255,0.6)';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(toSX(path[0][0]), toSY(path[0][1]));
        path.forEach(pt => ctx.lineTo(toSX(pt[0]), toSY(pt[1])));
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Start marker
      ctx.strokeStyle = 'rgba(16,185,129,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(toSX(3.4), toSY(2.6), 5, 0, Math.PI * 2); ctx.stroke();

      // Ball
      const [bx, by] = posRef.current;
      const sx = toSX(bx), sy = toSY(by);
      const ball = ctx.createRadialGradient(sx, sy, 0, sx, sy, 14);
      ball.addColorStop(0, '#fff'); ball.addColorStop(0.4, '#f97316'); ball.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = ball;
      ctx.beginPath(); ctx.arc(sx, sy, 14, 0, Math.PI * 2); ctx.fill();

      // Readouts
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 11px JetBrains Mono, monospace';
      ctx.fillText(`step ${stepRef.current}`, 10, 16);
      ctx.fillText(`J = ${LAND_F(bx, by).toFixed(3)}`, 10, 32);
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '10px Inter, sans-serif';
      ctx.fillText('bands = levels of J(θ₁,θ₂)', 10, H - 10);
      ctx.textAlign = 'right';
      ctx.fillText('θ₁ →', W - 8, H - 10);
      ctx.textAlign = 'left';
      ctx.fillText('θ₂ ↑', 8, 48);

      frame++;
      animFrame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(animFrame);
  }, [lr]);

  return (
    <div>
      <canvas ref={canvasRef} width={420} height={260}
        style={{ display: 'block', width: '100%', borderRadius: 10, border: '1px solid rgba(249,115,22,0.25)', background: 'rgba(5,8,15,0.5)' }} />
      <div style={{ display: 'flex', gap: 14, marginTop: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <Slider label="Learning rate η" value={lr} min={0.02} max={0.6} step={0.01} color="#f97316"
            onChange={setLr} format={v => v.toFixed(2)} />
        </div>
        <button className="btn btn-glass" style={{ padding: '7px 14px', fontSize: 12 }} onClick={() => resetRef.current()}>
          ↺ Restart
        </button>
        <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--cyan)' }}>
          step {readout.step} · J={readout.j.toFixed(2)}
        </span>
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.5 }}>
        A non-convex loss surface with local minima. Try a large η — the agent overshoots and oscillates; a small η crawls.
      </div>
    </div>
  );
}
