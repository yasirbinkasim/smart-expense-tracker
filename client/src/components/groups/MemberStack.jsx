import Avatar from "../ui/Avatar.jsx";

export default function MemberStack({ members, max = 4, size = 28 }) {
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  return (
    <div className="flex items-center">
      {shown.map((m, i) => (
        <span key={m.id} className={i ? "-ml-2" : ""} title={m.name}>
          <Avatar user={m} size={size} className="ring-2 ring-[#241942]" />
        </span>
      ))}
      {extra > 0 && (
        <span
          className="-ml-2 flex items-center justify-center rounded-full bg-white/10 text-xs font-semibold ring-2 ring-[#241942]"
          style={{ width: size, height: size }}
        >
          +{extra}
        </span>
      )}
    </div>
  );
}
