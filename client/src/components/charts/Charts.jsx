import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Pie, PieChart,
  ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

export const PALETTE = ["#00f2fe", "#ff6b81", "#7b5cff", "#ffb86b", "#4ade80", "#38bdf8", "#f472b6", "#94a3b8"];

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const AXIS = { stroke: "rgba(255,255,255,0.45)", fontSize: 12 };

const shortDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

function ChartTooltip({ active, payload, label, format, labelFormat }) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => p.value != null);
  if (!rows.length) return null;
  return (
    <div className="rounded-xl border border-white/15 bg-[#1a102f]/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      {label != null && <p className="mb-1 font-semibold text-white">{labelFormat ? labelFormat(label) : label}</p>}
      {rows.map((p) => (
        <p key={p.dataKey || p.name} className="flex items-center gap-2" style={{ color: p.payload?.fill || p.color }}>
          <span className="h-2 w-2 rounded-full" style={{ background: p.payload?.fill || p.color }} />
          {p.name}: <span className="font-semibold">{format(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export function CategoryPie({ data, format }) {
  const slices = data.map((d, i) => ({ ...d, fill: PALETTE[i % PALETTE.length] }));
  const total = slices.reduce((s, d) => s + d.value, 0);

  return (
    <div className="grid items-center gap-4 sm:grid-cols-2">
      <div className="relative h-56">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={slices} dataKey="value" nameKey="name" innerRadius={62} outerRadius={95} paddingAngle={3} stroke="none" />
            <Tooltip content={<ChartTooltip format={format} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-white/50">This month</span>
          <span className="text-lg font-bold">{format(total)}</span>
        </div>
      </div>
      <ul className="space-y-2">
        {slices.map((s) => (
          <li key={s.name} className="flex items-center gap-2 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.fill }} />
            <span className="flex-1 truncate text-white/80">{s.name}</span>
            <span className="text-white/50">{total ? Math.round((s.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function IncomeExpenseBars({ data, format }) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} {...AXIS} />
          <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => compact.format(v)} {...AXIS} />
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.05)" }} content={<ChartTooltip format={format} />} />
          <Legend wrapperStyle={{ fontSize: 12, color: "rgba(255,255,255,0.7)" }} />
          <Bar dataKey="income" name="Income" fill="#00f2fe" radius={[6, 6, 0, 0]} maxBarSize={28} />
          <Bar dataKey="expense" name="Expenses" fill="#ff6b81" radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RunwayChart({ points, today, format }) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} minTickGap={40} {...AXIS} />
          <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => compact.format(v)} {...AXIS} />
          <Tooltip content={<ChartTooltip format={format} labelFormat={shortDate} />} />
          <Legend wrapperStyle={{ fontSize: 12, color: "rgba(255,255,255,0.7)" }} />
          <ReferenceLine y={0} stroke="#ff6b81" strokeOpacity={0.6} />
          <ReferenceLine x={today} stroke="rgba(255,255,255,0.35)" strokeDasharray="4 4" label={{ value: "Today", fill: "rgba(255,255,255,0.6)", fontSize: 11, position: "insideTopLeft" }} />
          <Line type="monotone" dataKey="actual" name="Actual balance" stroke="#00f2fe" strokeWidth={2.5} dot={false} connectNulls={false} />
          <Line type="monotone" dataKey="projected" name="Forecast (current trend)" stroke="#7b5cff" strokeWidth={2.5} strokeDasharray="6 5" dot={false} connectNulls={false} />
          <Line type="monotone" dataKey="noIncome" name="If income stopped" stroke="#ff6b81" strokeWidth={2} strokeDasharray="2 5" dot={false} connectNulls={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
