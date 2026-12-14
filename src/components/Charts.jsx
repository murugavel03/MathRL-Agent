import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import { rlAgent } from '../data/rlAgent';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend, Filler);
ChartJS.defaults.color = '#94a3b8';
ChartJS.defaults.borderColor = 'rgba(255,255,255,0.06)';
ChartJS.defaults.font.family = "'Inter', system-ui, sans-serif";
ChartJS.defaults.font.size = 11;

function ChartPlaceholder({ icon, text }) {
  return (
    <div style={{ height: 200, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--text-muted)', textAlign: 'center' }}>
      <div style={{ fontSize: 28 }}>{icon}</div>
      <div style={{ fontSize: 12, lineHeight: 1.5, maxWidth: 240 }}>{text}</div>
    </div>
  );
}

// === Cumulative XP over time ===
export function XPJourneyChart({ xpHistory = [] }) {
  if (!xpHistory.length) {
    return <ChartPlaceholder icon="⚡" text="Complete your first lesson to start your XP journey chart." />;
  }

  const labels = xpHistory.map(pt => {
    const d = new Date(pt.t);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' +
      d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  });

  const data = {
    labels,
    datasets: [{
      label: 'Total XP',
      data: xpHistory.map(pt => pt.xp),
      borderColor: '#4f8ef7',
      backgroundColor: ctx => {
        const { chart } = ctx;
        const { ctx: c, chartArea } = chart;
        if (!chartArea) return 'rgba(79,142,247,0.15)';
        const g = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
        g.addColorStop(0, 'rgba(79,142,247,0.35)');
        g.addColorStop(1, 'rgba(79,142,247,0.02)');
        return g;
      },
      fill: true,
      tension: 0.35,
      pointBackgroundColor: '#22d3ee',
      pointBorderColor: '#0a0f1e',
      pointRadius: xpHistory.length > 40 ? 0 : 3,
      pointHoverRadius: 5,
      borderWidth: 2.5,
    }],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(10,15,30,0.95)',
        borderColor: 'rgba(79,142,247,0.4)',
        borderWidth: 1,
        padding: 10,
        displayColors: false,
        callbacks: { label: ctx => `${ctx.parsed.y} XP` },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { maxTicksLimit: 6, maxRotation: 0 } },
      y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' } },
    },
  };

  return (
    <div style={{ position: 'relative', height: 200 }}>
      <Line data={data} options={options} />
    </div>
  );
}

// === Average quiz score per topic ===
export function TopicMasteryChart({ state, topics }) {
  const attempted = topics.map(topic => {
    const scores = topic.lessons
      .map(l => state.quizScores[l.id])
      .filter(s => s !== undefined);
    if (!scores.length) return null;
    return {
      topic,
      avg: Math.round((scores.reduce((s, x) => s + x, 0) / scores.length) * 100),
    };
  }).filter(Boolean);

  if (!attempted.length) {
    return <ChartPlaceholder icon="🎯" text="Finish a topic quiz to see your mastery bars fill up." />;
  }

  const data = {
    labels: attempted.map(a => a.topic.name),
    datasets: [{
      label: 'Mastery %',
      data: attempted.map(a => a.avg),
      backgroundColor: attempted.map(a => a.topic.color + 'cc'),
      borderColor: attempted.map(a => a.topic.color),
      borderWidth: 1.5,
      borderRadius: 8,
      borderSkipped: false,
      barThickness: 34,
    }],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(10,15,30,0.95)',
        borderColor: 'rgba(79,142,247,0.4)',
        borderWidth: 1,
        padding: 10,
        displayColors: false,
        callbacks: { label: ctx => `${ctx.parsed.y}% average score` },
      },
    },
    scales: {
      x: { grid: { display: false } },
      y: {
        beginAtZero: true, max: 100,
        grid: { color: 'rgba(255,255,255,0.05)' },
        ticks: { callback: v => `${v}%` },
      },
    },
  };

  return (
    <div style={{ position: 'relative', height: 200 }}>
      <Bar data={data} options={options} />
    </div>
  );
}

// === Live Q-table heatmap ===
export function QTableHeatmap({ topics, difficulties = ['Beginner', 'Intermediate', 'Advanced'] }) {
  const qTable = rlAgent.qTable || {};
  const values = [];
  topics.forEach(topic => {
    difficulties.forEach(diff => {
      const cell = qTable[`${topic.id}-${diff}`];
      if (cell) values.push(cell.present);
    });
  });
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const norm = v => (max - min ? (v - min) / (max - min) : 0.5);

  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `minmax(90px, 1.2fr) repeat(${difficulties.length}, 1fr)`, gap: 6, minWidth: 360 }}>
        <div />
        {difficulties.map(d => (
          <div key={d} style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.5px', paddingBottom: 4 }}>
            {d}
          </div>
        ))}
        {topics.map(topic => (
          <React.Fragment key={topic.id}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: topic.color, flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{topic.name}</span>
            </div>
            {difficulties.map(diff => {
              const cell = qTable[`${topic.id}-${diff}`];
              const v = cell ? cell.present : 0;
              const n = norm(v);
              return (
                <div key={diff} title={`Q(${topic.id}, ${diff}, present) = ${v.toFixed(3)}`}
                  style={{
                    padding: '10px 6px', borderRadius: 8, textAlign: 'center',
                    background: `rgba(79,142,247,${(0.06 + n * 0.55).toFixed(3)})`,
                    border: `1px solid rgba(79,142,247,${(0.15 + n * 0.5).toFixed(3)})`,
                    fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700,
                    color: n > 0.55 ? '#dbeafe' : 'var(--text-secondary)',
                    transition: 'background 0.4s ease',
                  }}>
                  {v.toFixed(2)}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
