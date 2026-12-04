"use client";

import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DashboardDto } from "@/lib/api/types";

type Day = DashboardDto["weeklyLearningTime"][number];

function DayTick(props: { x?: number | string; y?: number | string; payload?: { value: string; index: number }; days: Day[] }) {
  const { payload, days } = props;
  const x = Number(props.x ?? 0);
  const y = Number(props.y ?? 0);
  const today = payload ? days[payload.index]?.today : false;
  return (
    <text
      x={x}
      y={y + 12}
      textAnchor="middle"
      fontSize={11}
      fontWeight={today ? 700 : 400}
      fill={today ? "var(--rh-ink)" : "var(--rh-text-muted)"}
    >
      {payload?.value}
    </text>
  );
}

/** "Learning time this week" bars with the dashed daily-goal line (Figma dashboard). */
export function WeeklyChart({ days, goal }: { days: Day[]; goal: number }) {
  const max = Math.max(goal, ...days.map((d) => d.minutes)) * 1.15;
  return (
    <div className="h-[120px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={days} margin={{ top: 6, right: 0, bottom: 0, left: 0 }} barCategoryGap="28%">
          <XAxis
            dataKey="dayLabel"
            axisLine={false}
            tickLine={false}
            interval={0}
            tick={(p) => <DayTick {...p} days={days} />}
          />
          <YAxis hide domain={[0, max || 1]} />
          <Tooltip
            cursor={{ fill: "var(--rh-pale)" }}
            formatter={(v) => [`${v} min`, "Learning time"]}
            labelFormatter={(l) => String(l)}
            contentStyle={{ borderRadius: 12, borderColor: "var(--rh-sky)", fontSize: 12, color: "var(--rh-ink)" }}
          />
          <ReferenceLine
            y={goal}
            stroke="var(--rh-text-muted)"
            strokeOpacity={0.6}
            strokeDasharray="4 4"
            ifOverflow="extendDomain"
          />
          <Bar dataKey="minutes" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {days.map((d) => (
              <Cell key={d.date} fill={d.today ? "var(--rh-brand-soft)" : "var(--rh-sky)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
