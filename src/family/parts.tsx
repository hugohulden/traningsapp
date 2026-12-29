export const COLORS = ['#2E7D4F', '#C2417A', '#1F4E8C', '#B5541A', '#6B4FA0', '#0F6E78'];

export function Avatar({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ background: color, width: size, height: size, fontSize: size * 0.42 }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
