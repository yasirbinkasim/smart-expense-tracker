function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.length > 4 && part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    )
  );
}

export default function Markdown({ text }) {
  const out = [];
  let items = [];
  let ordered = false;

  const flush = (key) => {
    if (!items.length) return;
    const Tag = ordered ? "ol" : "ul";
    out.push(
      <Tag key={`list-${key}`} className={`my-2 space-y-1 pl-5 marker:text-neon ${ordered ? "list-decimal" : "list-disc"}`}>
        {items}
      </Tag>
    );
    items = [];
  };

  text.split("\n").forEach((raw, i) => {
    const line = raw.trimEnd();
    const heading = /^#{1,3}\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const number = /^\s*\d+[.)]\s+(.*)$/.exec(line);

    if (bullet || number) {
      const isOrdered = Boolean(number);
      if (items.length && isOrdered !== ordered) flush(i);
      ordered = isOrdered;
      items.push(<li key={i}>{inline((bullet || number)[1])}</li>);
      return;
    }
    flush(i);
    if (heading) {
      out.push(
        <h3 key={i} className="mt-4 text-xs font-bold uppercase tracking-wider text-neon first:mt-0">
          {inline(heading[1])}
        </h3>
      );
    } else if (line.trim()) {
      out.push(
        <p key={i} className="my-1.5">
          {inline(line)}
        </p>
      );
    }
  });
  flush("end");

  return <div className="text-sm leading-relaxed text-white/80">{out}</div>;
}
