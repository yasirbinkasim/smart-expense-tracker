import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const AXIS = { stroke: "rgba(255,255,255,0.45)", fontSize: 12 };

function Tip({ active, payload, label, format }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/15 bg-[#1a102f]/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="mb-1 font-semibold">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}: <span className="font-semibold">{format(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export default function PaidShareChart({ rows, format }) {
  const data = rows.map((r) => ({ name: r.name.split(" ")[0], Paid: r.paid, "Fair share": r.share }));
  return (
    <div className="h-60">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} {...AXIS} />
          <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => compact.format(v)} {...AXIS} />
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.05)" }} content={<Tip format={format} />} />
          <Legend wrapperStyle={{ fontSize: 12, color: "rgba(255,255,255,0.7)" }} />
          <Bar dataKey="Paid" fill="#00f2fe" radius={[6, 6, 0, 0]} maxBarSize={28} />
          <Bar dataKey="Fair share" fill="#7b5cff" radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
