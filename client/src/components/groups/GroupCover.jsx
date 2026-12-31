import { useState } from "react";
import { Heart, Home, Layers, Plane } from "lucide-react";

export const GROUP_TYPES = {
  roommates: {
    label: "Roommates",
    icon: Home,
    gradient: "from-[#00f2fe]/40 via-[#7b5cff]/30 to-[#1a102f]",
    image: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=60",
  },
  trip: {
    label: "Trip",
    icon: Plane,
    gradient: "from-[#ff6b81]/40 via-[#7b5cff]/30 to-[#1a102f]",
    image: "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=800&q=60",
  },
  couple: {
    label: "Couple",
    icon: Heart,
    gradient: "from-[#ff6b81]/40 via-[#00f2fe]/20 to-[#1a102f]",
    image: "https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?w=800&q=60",
  },
  other: {
    label: "Other",
    icon: Layers,
    gradient: "from-[#7b5cff]/40 via-[#00f2fe]/20 to-[#1a102f]",
    image: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800&q=60",
  },
};

export default function GroupCover({ type = "other", className = "" }) {
  const meta = GROUP_TYPES[type] || GROUP_TYPES.other;
  const [broken, setBroken] = useState(false);
  const Icon = meta.icon;

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${meta.gradient} ${className}`}>
      {!broken && (
        <img
          src={meta.image}
          alt=""
          loading="lazy"
          onError={() => setBroken(true)}
          className="absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-luminosity"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-amethyst/90 via-amethyst/30 to-transparent" />
      <span className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-amethyst/60 text-neon shadow-[0_0_20px_rgba(0,242,254,0.25)] backdrop-blur-md">
        <Icon size={22} aria-hidden="true" />
      </span>
    </div>
  );
}
