'use client';

/**
 * US market-access map — port of `design/us-map.js` (handoff §7).
 *
 * The handoff calls this component "portable ... can be adapted nearly as-is",
 * and the port keeps its behavior: Albers USA projection fitted to the box, one
 * path per state filled by approval environment, a standing dot at the centroid
 * carrying the record count, a cursor-following tooltip that flips near the
 * edges, env-filter dimming to 0.13 fill-opacity, and ResizeObserver redraws.
 *
 * Three things change deliberately:
 *  · d3-geo and topojson-client are npm dependencies, not CDN <script> tags with
 *    SRI hashes, and the geometry is served from `/geo/` — §7 and §10 both flag
 *    the prototype's network fetch of the TopoJSON as a known weakness.
 *  · The SVG is rendered by React instead of assembled as an innerHTML string.
 *  · Selection is a callback, not a bubbling CustomEvent on `document`.
 *
 * The map is decorative-with-data: §8 requires "a non-visual equivalent for the
 * map (the state detail table serves as the accessible view — make it reachable
 * without the map)". The state picker and detail table beside it do that job, so
 * this SVG is labelled as an image and left out of the tab order.
 */
import { geoAlbersUsa, geoCentroid, geoPath } from 'd3-geo';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { feature } from 'topojson-client';
import type { FeatureCollection, Geometry } from 'geojson';
import type { Topology } from 'topojson-specification';
import { DOT_META, ENV_META, FIPS_TO_CODE, jurisdictionPosture } from '@/data/map';
import type { EnvKey } from '@/lib/tokens';

const GEOMETRY_URL = '/geo/us-states-10m.json';
const TOOLTIP_W = 250;

type StateFeature = { id: string; code: string; d: string; centroid: [number, number] | null };

let geometryCache: Promise<FeatureCollection<Geometry>> | null = null;

function loadGeometry(): Promise<FeatureCollection<Geometry>> {
  if (!geometryCache) {
    geometryCache = fetch(GEOMETRY_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`geometry ${res.status}`);
        return res.json() as Promise<Topology>;
      })
      .then((topo) => feature(topo, topo.objects.states!) as FeatureCollection<Geometry>);
  }
  return geometryCache;
}

export function UsMap({
  selected, envFilter, onSelect, height = 380,
}: {
  selected?: string;
  envFilter?: EnvKey | '';
  onSelect?: (code: string, name: string) => void;
  height?: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [collection, setCollection] = useState<FeatureCollection<Geometry> | null>(null);
  const [failed, setFailed] = useState(false);
  const [width, setWidth] = useState(0);
  const [tip, setTip] = useState<{ code: string; x: number; y: number } | null>(null);

  useEffect(() => {
    let live = true;
    loadGeometry().then(
      (fc) => { if (live) setCollection(fc); },
      () => { if (live) setFailed(true); },
    );
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const node = hostRef.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(node);
    setWidth(node.clientWidth);
    return () => observer.disconnect();
  }, []);

  /** Projection is fitted to [w, h-4], matching the prototype. */
  const states = useMemo<StateFeature[]>(() => {
    if (!collection || !width) return [];
    const projection = geoAlbersUsa().fitSize([width, height - 4], collection);
    const path = geoPath(projection);

    return collection.features.flatMap((f) => {
      const code = FIPS_TO_CODE[String(f.id)];
      const d = path(f);
      if (!code || !d) return [];
      const centroid = projection(geoCentroid(f));
      return [{
        id: String(f.id),
        code,
        d,
        centroid: centroid ? [centroid[0], centroid[1]] as [number, number] : null,
      }];
    });
  }, [collection, width, height]);

  const onMove = useCallback((event: React.MouseEvent<SVGSVGElement>) => {
    const code = (event.target as SVGElement).getAttribute?.('data-code');
    const host = hostRef.current;
    if (!code || !host) { setTip(null); return; }

    const rect = host.getBoundingClientRect();
    let x = event.clientX - rect.left + 14;
    let y = event.clientY - rect.top + 12;
    // Flip near the right and bottom edges (§7).
    if (x > rect.width - TOOLTIP_W - 10) x = event.clientX - rect.left - TOOLTIP_W;
    if (y > rect.height - 110) y = event.clientY - rect.top - 100;
    setTip({ code, x, y });
  }, []);

  const selectedCode = selected?.toUpperCase() ?? '';
  const hovered = tip ? jurisdictionPosture(tip.code) : null;

  return (
    <div ref={hostRef} className="relative block" style={{ height }}>
      {failed ? (
        <p className="grid h-full place-items-center px-[16px] text-center text-cell text-ink-400">
          Jurisdiction geometry could not be loaded. The state list and record tables below
          carry the same information.
        </p>
      ) : states.length === 0 ? (
        <p className="grid h-full place-items-center text-cell text-[#94A3B8]">
          Loading jurisdiction geometry…
        </p>
      ) : (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block"
          role="img"
          aria-label="United States map: fill shows which authority governs approvals in each state, dots show Komline's standing. The same information is in the state detail tables below."
          onMouseMove={onMove}
          onMouseLeave={() => setTip(null)}
          onClick={(event) => {
            const code = (event.target as SVGElement).getAttribute?.('data-code');
            if (code) onSelect?.(code, jurisdictionPosture(code).name);
          }}
        >
          {states.map((state) => {
            const { env } = jurisdictionPosture(state.code);
            const dimmed = Boolean(envFilter) && env !== envFilter;
            return (
              <path
                key={state.id}
                d={state.d}
                data-code={state.code}
                fill={ENV_META[env].color}
                fillOpacity={dimmed ? 0.13 : 1}
                stroke="#FFFFFF"
                strokeWidth={0.8}
                className="cursor-pointer transition-[fill-opacity] duration-200"
              />
            );
          })}

          {/* Selection outline sits above the fills, below the dots. */}
          {states
            .filter((s) => s.code === selectedCode)
            .map((s) => (
              <path
                key={`sel-${s.id}`}
                d={s.d}
                fill="none"
                stroke="#0B2239"
                strokeWidth={2.2}
                pointerEvents="none"
              />
            ))}

          {states.map((state) => {
            const { env, standing } = jurisdictionPosture(state.code);
            const dimmed = Boolean(envFilter) && env !== envFilter;
            if (!standing || dimmed || !state.centroid) return null;

            const [key, count] = standing;
            const isSelected = state.code === selectedCode;
            const [cx, cy] = state.centroid;

            return (
              <g key={`dot-${state.id}`} pointerEvents="none">
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 6.5 : 5}
                  fill={DOT_META[key].color}
                  stroke="#FFFFFF"
                  strokeWidth={1.6}
                />
                {count > 1 ? (
                  <text
                    x={cx}
                    y={cy + 0.5}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={6.5}
                    fontWeight={800}
                    fill="#FFFFFF"
                    className="font-sans"
                  >
                    {count}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      )}

      {tip && hovered ? (
        <div
          aria-hidden
          className="pointer-events-none absolute z-5 rounded-chip bg-navy-900 px-[11px] py-[8px] text-[11.5px] leading-[1.45] text-white shadow-[var(--shadow-tooltip)]"
          style={{ left: tip.x, top: tip.y, maxWidth: TOOLTIP_W }}
        >
          <div className="text-[12.5px] font-extrabold">{hovered.name}</div>
          <div className="mt-[4px] flex items-center gap-[6px]">
            <span
              className="size-[9px] flex-none rounded-[2px] outline outline-white/40"
              style={{ backgroundColor: ENV_META[hovered.env].color }}
            />
            {ENV_META[hovered.env].label}
          </div>
          {hovered.standing ? (
            <div className="mt-[3px] flex items-center gap-[6px]">
              <span
                className="size-[9px] flex-none rounded-full outline outline-white/40"
                style={{ backgroundColor: DOT_META[hovered.standing[0]].color }}
              />
              {DOT_META[hovered.standing[0]].label} · {hovered.standing[1]}{' '}
              record{hovered.standing[1] > 1 ? 's' : ''}
            </div>
          ) : (
            <div className="mt-[3px] text-[#B8C7D4]">No Komline records in the register yet</div>
          )}
          <div className="mt-[4px] text-[#8FA9BE]">Click for records, registries &amp; competitors</div>
        </div>
      ) : null}
    </div>
  );
}
