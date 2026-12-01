import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-md bg-navy font-serif text-lg font-bold text-white">
        G<span className="text-gold">K</span>
      </span>
      <span className="leading-tight">
        <span className="block font-serif text-lg font-semibold text-ink">GK Academy</span>
        <span className="block text-[11px] uppercase tracking-[0.18em] text-muted">Daily Learning</span>
      </span>
    </Link>
  );
}
