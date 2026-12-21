"use client";

import React from 'react';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { TrendingUp } from 'lucide-react';

interface ChartDataPoint {
  name: string;
  average: number;
}

interface PlayerStatsChartProps {
  data: ChartDataPoint[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3.5 border border-slate-200 shadow-lg rounded-xl">
        <p className="font-bold text-[#0E223D] text-xs mb-1">{label}</p>
        <p className="text-[#1467A3] font-display font-extrabold text-2xl tabular-nums leading-none">
          {payload[0].value.toFixed(2).replace('.', ',')} <span className="font-sans text-xs text-slate-500 font-semibold">pts</span>
        </p>
      </div>
    );
  }
  return null;
};

export default function PlayerStatsChart({ data }: PlayerStatsChartProps) {
  if (!data || data.length === 0) {
    return null;
  }

  const averages = data.map(d => d.average);
  const minAvg = Math.min(...averages);
  const maxAvg = Math.max(...averages);

  const yDomain = [
    Math.max(0, Math.floor(minAvg - 1)),
    Math.ceil(maxAvg + 1)
  ];

  return (
    <div className="card-club p-5 sm:p-6 rounded-3xl w-full">
      <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#0E223D] mb-5 flex items-center gap-2">
        <TrendingUp size={19} className="text-[#1C82C9]" />
        <span>Évolution de la moyenne</span>
      </h3>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{
              top: 5,
              right: 10,
              left: -20,
              bottom: 0,
            }}
          >
            <defs>
              <linearGradient id="colorAverage" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#1C82C9" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#1C82C9" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#64748B', fontSize: 11, fontWeight: 600 }}
              dy={10}
            />
            <YAxis
              domain={yDomain}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#64748B', fontSize: 11, fontWeight: 600 }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="average"
              stroke="#1C82C9"
              strokeWidth={3.5}
              fillOpacity={1}
              fill="url(#colorAverage)"
              activeDot={{ r: 6, strokeWidth: 0, fill: '#1467A3' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
