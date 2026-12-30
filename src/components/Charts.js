'use client';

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
import { Bar, Line } from 'react-chartjs-2';
import { formatINR } from '@/lib/advisor';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler
);

const HOUR_LABELS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);

export function TrafficCurveChart({ curve }) {
  const data = {
    labels: HOUR_LABELS,
    datasets: [
      {
        label: 'Requests / sec',
        data: curve,
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.14)',
        borderWidth: 2,
        pointRadius: 2.5,
        pointHoverRadius: 5,
        tension: 0.28,
        fill: true,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.parsed.y} req/s`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { maxTicksLimit: 8, font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        ticks: { font: { size: 11 } },
        title: { display: true, text: 'req/s', font: { size: 11 } },
      },
    },
  };

  return (
    <div className="chart-box-sm">
      <Line data={data} options={options} />
    </div>
  );
}

export function CostComparisonChart({ monthlyComparison, mixedBest }) {
  const rows = [...monthlyComparison];
  if (mixedBest) {
    rows.push({
      name: `Mixed Plan (${mixedBest.vmShortName})`,
      compute: mixedBest.compute,
      storage: mixedBest.storage,
      transfer: mixedBest.transfer,
    });
  }

  const data = {
    labels: rows.map((r) =>
      r.name
        .replace(' (Amortized)', '')
        .replace('On-Demand IaaS', 'On-Demand')
        .replace('Reserved IaaS', 'Reserved')
        .replace('PaaS App Instance', 'PaaS')
        .replace('SaaS Subscription', 'SaaS')
    ),
    datasets: [
      {
        label: 'Compute / Hardware',
        data: rows.map((r) => r.compute),
        backgroundColor: '#2563eb',
        borderRadius: 4,
      },
      {
        label: 'Storage',
        data: rows.map((r) => r.storage),
        backgroundColor: '#10b981',
        borderRadius: 4,
      },
      {
        label: 'Data Transfer Out',
        data: rows.map((r) => r.transfer),
        backgroundColor: '#f59e0b',
        borderRadius: 4,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { boxWidth: 12, font: { size: 12 } } },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${formatINR(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      x: { stacked: true, grid: { display: false }, ticks: { font: { size: 11 } } },
      y: {
        stacked: true,
        beginAtZero: true,
        ticks: {
          font: { size: 11 },
          callback: (val) => `₹${Number(val).toLocaleString('en-IN')}`,
        },
      },
    },
  };

  return (
    <div className="chart-box">
      <Bar data={data} options={options} />
    </div>
  );
}

export function ElasticityChart({ simulation }) {
  const hourly = simulation.hourly;

  const data = {
    labels: hourly.map((h) => h.label),
    datasets: [
      {
        label: 'Fixed Peak Provisioning',
        data: hourly.map((h) => h.fixedPeak),
        borderColor: '#94a3b8',
        borderDash: [6, 5],
        borderWidth: 2,
        pointRadius: 0,
        stepped: 'before',
      },
      {
        label: 'Instances Needed (70% target)',
        data: hourly.map((h) => h.needed),
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.12)',
        borderWidth: 2.5,
        stepped: 'before',
        fill: true,
        pointRadius: hourly.map((h) => (h.slaBreach ? 6 : 2)),
        pointBackgroundColor: hourly.map((h) => (h.slaBreach ? '#dc2626' : '#2563eb')),
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
      },
      {
        label: 'Serving Instances (1h scale-up delay)',
        data: hourly.map((h) => h.serving),
        borderColor: '#059669',
        borderWidth: 2,
        stepped: 'before',
        pointRadius: 2,
        pointBackgroundColor: '#059669',
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { boxWidth: 12, font: { size: 12 } } },
      tooltip: {
        callbacks: {
          afterLabel: (ctx) => {
            const row = hourly[ctx.dataIndex];
            if (ctx.datasetIndex === 1 && row.slaBreach) {
              return `SLA BREACH: ${row.deficitInstances} instance(s) delayed (${row.rps} req/s)`;
            }
            if (ctx.datasetIndex === 1) {
              return `Traffic: ${row.rps} req/s`;
            }
            return '';
          },
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { maxTicksLimit: 12, font: { size: 11 } } },
      y: {
        beginAtZero: true,
        ticks: { stepSize: 1, precision: 0, font: { size: 11 } },
        title: { display: true, text: 'Instances', font: { size: 11 } },
      },
    },
  };

  return (
    <div className="chart-box">
      <Line data={data} options={options} />
    </div>
  );
}

export function BreakEvenChart({ breakEven }) {
  const data = {
    labels: breakEven.series.map((p) => (p.month % 6 === 0 ? `M${p.month}` : `M${p.month}`)),
    datasets: [
      {
        label: 'On-Premise Cumulative Cost',
        data: breakEven.series.map((p) => p.onPremCumulative),
        borderColor: '#dc2626',
        backgroundColor: 'rgba(220, 38, 38, 0.08)',
        borderWidth: 2.5,
        pointRadius: breakEven.series.map((p) => (p.month === breakEven.breakEvenMonth ? 7 : 0)),
        pointBackgroundColor: '#dc2626',
        fill: false,
      },
      {
        label: `${breakEven.comparedCloudOption}`,
        data: breakEven.series.map((p) => p.cloudCumulative),
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.08)',
        borderWidth: 2.5,
        pointRadius: breakEven.series.map((p) => (p.month === breakEven.breakEvenMonth ? 7 : 0)),
        pointBackgroundColor: '#059669',
        fill: false,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { boxWidth: 12, font: { size: 12 } } },
      tooltip: {
        callbacks: {
          title: (items) => `Month ${items[0].dataIndex}`,
          label: (ctx) => `${ctx.dataset.label}: ${formatINR(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { maxTicksLimit: 9, font: { size: 11 } } },
      y: {
        beginAtZero: true,
        ticks: {
          font: { size: 11 },
          callback: (val) => `₹${(Number(val) / 100000).toFixed(1)}L`,
        },
      },
    },
  };

  return (
    <div className="chart-box">
      <Line data={data} options={options} />
    </div>
  );
}

export function CompareTotalsChart({ scenarioA, scenarioB }) {
  const labels = scenarioA.result.monthlyComparison.map((r) =>
    r.name
      .replace(' (Amortized)', '')
      .replace('On-Demand IaaS', 'On-Demand')
      .replace('Reserved IaaS', 'Reserved')
      .replace('PaaS App Instance', 'PaaS')
      .replace('SaaS Subscription', 'SaaS')
      .replace(/\s*\(.*?\)/, '')
  );

  const data = {
    labels,
    datasets: [
      {
        label: scenarioA.title,
        data: scenarioA.result.monthlyComparison.map((r) => r.total),
        backgroundColor: '#2563eb',
        borderRadius: 5,
      },
      {
        label: scenarioB.title,
        data: scenarioB.result.monthlyComparison.map((r) => r.total),
        backgroundColor: '#4f46e5',
        borderRadius: 5,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${formatINR(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false } },
      y: {
        beginAtZero: true,
        ticks: {
          callback: (val) => `₹${Number(val).toLocaleString('en-IN')}`,
        },
      },
    },
  };

  return (
    <div className="chart-box">
      <Bar data={data} options={options} />
    </div>
  );
}
