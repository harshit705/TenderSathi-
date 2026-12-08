"use client";

import React from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer
} from "recharts";

interface CategoryPieChartProps {
  data: Array<{ name: string; value: number }>;
  colors: string[];
  height?: number;
}

export default function CategoryPieChart({ data, colors, height = 180 }: CategoryPieChartProps) {
  return (
    <ResponsiveContainer width="45%" height={height}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={45}
          outerRadius={65}
          paddingAngle={3}
          dataKey="value"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}
