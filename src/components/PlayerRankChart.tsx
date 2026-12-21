"use client";

import React from 'react';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { Award } from 'lucide-react';

interface ChartDataPoint {
  name: string;
  rank: number;
}

interface PlayerRankChartProps {
  data: ChartDataPoint[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const rankValue = payload[0].value;
    return (
      <div className="bg-white p-3.5 border border-slate-200 shadow-lg rounded-xl">
        <p className="font-bold text-[#0E223D] text-xs mb-1">{label}</p>
        <p className="text-[#D95B09] font-display font-extrabold text-2xl tabular-nums leading-none">
          #{rankValue} <span className="font-sans text-xs text-slate-500 font-semibold">au classement</span>
        </p>
      </div>
    );
  }
  return null;
};

export default function PlayerRankChart({ data }: PlayerRankChartProps) {
  if (!data || data.length === 0) {
    return null;
  }

  const ranks = data.map(d => d.rank);
  const minRank = Math.min(...ranks);
  const maxRank = Math.max(...ranks);

  const yDomain = [
    Math.max(1, minRank - 2),
    maxRank + 2
  ];

  return (
    <div className="card-club p-5 sm:p-6 rounded-3xl w-full">
      <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#0E223D] mb-5 flex items-center gap-2">
        <Award size={19} className="text-[#F06D16]" />
        <span>Évolution du classement</span>
      </h3>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{
              top: 15,
              right: 10,
              left: -20,
              bottom: 0,
            }}
          >
            <defs>
              <linearGradient id="colorRank" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#F06D16" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#F06D16" stopOpacity={0} />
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
              reversed={true}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="stepAfter"
              dataKey="rank"
              stroke="#F06D16"
              strokeWidth={3.5}
              fillOpacity={1}
              fill="url(#colorRank)"
              activeDot={{ r: 6, strokeWidth: 0, fill: '#D95B09' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
