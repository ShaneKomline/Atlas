'use client';

/**
 * Sidebar — 232px, #0B2239, fixed (handoff §4).
 *
 * Brand block, the All | Regulatory | Lab & R&D pillar toggle, nav sections with
 * optional count badges, and the prototype-provenance footer. The pillar toggle
 * filters which nav sections appear; OPERATE and SYSTEM always show.
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV, REGISTRY_COUNT } from '@/data';
import { screenHref, SCREEN_PILLAR, type Pillar } from '@/lib/routes';
import { useUi } from '@/components/ui/UiProvider';

const PILLAR_TABS: [Pillar, string][] = [
  ['all', 'All'],
  ['reg', 'Regulatory'],
  ['lab', 'Lab & R&D'],
];

/** Which nav item owns a given path, including detail screens (§4 active state). */
function isActive(screen: string, pathname: string): boolean {
  const href = screenHref(screen);
  if (screen === 'command') return pathname === '/';
  if (screen === 'opps') return pathname.startsWith('/opportunities') || pathname.startsWith('/initiative');
  if (screen === 'lab') return pathname.startsWith('/lab') || pathname.startsWith('/program');
  if (screen === 'decisions') return pathname.startsWith('/decisions') || pathname.startsWith('/screening');
  return pathname.startsWith(href.split('?')[0] ?? href);
}

export function Sidebar() {
  const pathname = usePathname();
  const { pillar, setPillar } = useUi();

  const items = NAV.filter((entry) => {
    if (!Array.isArray(entry)) {
      const header = entry.header;
      if (pillar === 'all' || header === 'OPERATE' || header === 'SYSTEM') return true;
      return (pillar === 'reg' && header === 'REGULATORY APPROVALS')
        || (pillar === 'lab' && header === 'LAB & R&D');
    }
    const itemPillar = SCREEN_PILLAR[entry[0]];
    return pillar === 'all' || !itemPillar || itemPillar === pillar;
  });

  return (
    <nav
      aria-label="Main"
      className="fixed inset-y-0 left-0 z-30 flex w-sidebar flex-col overflow-y-auto bg-navy-900"
    >
      <div className="px-[16px] pt-[14px] pb-[12px]">
        <Link href="/" className="block">
          <span className="block text-[15px] leading-tight font-extrabold text-white">
            AquaShield <span className="text-cyan-400">Atlas</span>
          </span>
          <span className="mt-[4px] block text-[9px] font-bold tracking-[0.6px] text-[#5E7A93] uppercase">
            Market access &amp; design navigator
          </span>
        </Link>
      </div>

      <div className="px-[12px] pb-[12px]">
        <div
          role="group"
          aria-label="Pillar"
          className="flex gap-[2px] rounded-chip bg-navy-800 p-[3px]"
        >
          {PILLAR_TABS.map(([id, label]) => {
            const on = pillar === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => setPillar(id)}
                className="flex-1 rounded-[4px] px-[6px] py-[5px] text-[10.5px] font-bold transition-colors duration-200"
                style={{
                  backgroundColor: on ? '#2FB3C4' : 'transparent',
                  color: on ? '#06212F' : '#8FA9BE',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="flex-1 px-[8px]">
        {items.map((entry, i) => {
          if (!Array.isArray(entry)) {
            return (
              <li
                key={`${entry.header}-${i}`}
                className="px-[8px] pt-[13px] pb-[5px] text-[9px] font-bold tracking-[0.7px] text-[#6E869B] uppercase"
              >
                {entry.header}
              </li>
            );
          }
          const [screen, label, dot, count] = entry;
          const active = isActive(screen, pathname);
          // The register's watched-list count is derived, not hard-coded.
          const badge = screen === 'registries' ? REGISTRY_COUNT : count;

          return (
            <li key={screen} className="relative">
              <Link
                href={screenHref(screen)}
                aria-current={active ? 'page' : undefined}
                className="flex items-center gap-[9px] rounded-[5px] px-[8px] py-[7px] text-body transition-colors duration-200 hover:bg-[#123A5A]"
                style={{
                  backgroundColor: active ? '#123A5A' : 'transparent',
                  color: active ? '#FFFFFF' : '#C7D5E2',
                  fontWeight: active ? 700 : 600,
                }}
              >
                {active ? (
                  <span
                    aria-hidden
                    className="absolute inset-y-[3px] left-0 w-[3px] rounded-r-[2px] bg-cyan-400"
                  />
                ) : null}
                <span aria-hidden className="size-[5px] shrink-0 rounded-full" style={{ backgroundColor: dot }} />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {badge ? (
                  <span className="shrink-0 rounded-[4px] bg-[#16344F] px-[5px] py-[1px] text-[10px] font-bold text-[#9FB6C9]">
                    {badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <footer className="px-[16px] pt-[14px] pb-[13px] text-[10px] leading-[1.5] text-[#6E869B]">
        <p>Prototype v3 · rev 30 Jul 2026 · demo data</p>
        <p className="mt-[3px]">Reads document + meeting evidence · no live writes</p>
      </footer>
    </nav>
  );
}
