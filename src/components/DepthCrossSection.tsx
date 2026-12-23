import React from 'react';
import { EarthquakeEvent } from '../sim/types';

interface DepthCrossSectionProps {
  depthKm: number;
  magnitude: number;
  activeEvent?: EarthquakeEvent | null;
}

/**
 * Interactive cutaway SVG of Earth's crust / upper mantle showing selected hypocenter depth
 * and animated P/S wave arcs traveling up to the surface station array.
 */
export const DepthCrossSection: React.FC<DepthCrossSectionProps> = ({
  depthKm,
  magnitude,
  activeEvent,
}) => {
  const maxDepthScale = 650;
  const viewW = 256;
  const viewH = 98;
  const surfaceY = 20;
  const maxBottomY = 88;

  // Slightly non-linear scale so shallow depths (5-50 km) remain clearly distinguishable
  const depthToY = (d: number) => {
    const t = Math.pow(Math.min(1, Math.max(0, d / maxDepthScale)), 0.65);
    return surfaceY + 6 + t * (maxBottomY - surfaceY - 8);
  };

  const displayDepth = activeEvent ? activeEvent.depthKm : depthKm;
  const hypoY = depthToY(displayDepth);
  const hypoX = viewW * 0.5;

  // Compute scaled live wave radii in cross-section coordinates
  const pxPerKm = (maxBottomY - surfaceY) / maxDepthScale;
  const pR = activeEvent ? Math.min(200, activeEvent.elapsedSec * activeEvent.vpKmS * pxPerKm * 2.2) : 0;
  const sR = activeEvent ? Math.min(200, activeEvent.elapsedSec * activeEvent.vsKmS * pxPerKm * 2.2) : 0;

  return (
    <div className="bg-[#091019] border border-[#223044] rounded overflow-hidden">
      <div className="flex items-center justify-between px-2.5 py-1 border-b border-[#1c2838] text-[10px] text-slate-400">
        <span>Řez zemskou kůrou</span>
        <span className="font-mono tabular-nums text-slate-300">-{Math.round(displayDepth)} km</span>
      </div>
      <svg viewBox={`0 0 ${viewW} ${viewH}`} className="w-full h-[98px] block">
        <defs>
          <clipPath id="earthClip">
            <rect x="0" y={surfaceY} width={viewW} height={viewH - surfaceY} />
          </clipPath>
        </defs>

        {/* Sky / surface horizon */}
        <rect x="0" y="0" width={viewW} height={surfaceY} fill="#0c1522" />

        {/* Crust layer (0-35 km) */}
        <rect x="0" y={surfaceY} width={viewW} height={depthToY(35) - surfaceY} fill="#1b2636" />
        {/* Upper mantle */}
        <rect
          x="0"
          y={depthToY(35)}
          width={viewW}
          height={viewH - depthToY(35)}
          fill="#121a26"
        />

        {/* Moho boundary line */}
        <line
          x1="0"
          y1={depthToY(35)}
          x2={viewW}
          y2={depthToY(35)}
          stroke="#334155"
          strokeDasharray="3 3"
          strokeWidth="0.9"
        />
        <text x="6" y={depthToY(35) - 3} fontSize="8" fill="#64748b" fontFamily="IBM Plex Mono, monospace">
          Kůra (35 km)
        </text>

        {/* Depth reference line */}
        <line
          x1="0"
          y1={depthToY(300)}
          x2={viewW}
          y2={depthToY(300)}
          stroke="#1e293b"
          strokeDasharray="2 4"
          strokeWidth="0.8"
        />
        <text x="6" y={depthToY(300) - 3} fontSize="7.5" fill="#475569" fontFamily="IBM Plex Mono, monospace">
          300 km
        </text>

        {/* Surface ground line */}
        <line x1="0" y1={surfaceY} x2={viewW} y2={surfaceY} stroke="#475569" strokeWidth="1.5" />

        {/* Surface stations silhouettes */}
        {[0.18, 0.34, 0.66, 0.82].map((frac, idx) => (
          <polygon
            key={idx}
            points={`${viewW * frac},${surfaceY - 6} ${viewW * frac + 4},${surfaceY} ${viewW * frac - 4},${surfaceY}`}
            fill="#64748b"
          />
        ))}

        {/* Vertical axis from epicenter to hypocenter */}
        <line
          x1={hypoX}
          y1={surfaceY}
          x2={hypoX}
          y2={hypoY}
          stroke="#f59e0b"
          strokeOpacity="0.45"
          strokeDasharray="2 2"
          strokeWidth="1"
        />

        {/* Animated wave spheres inside cross-section */}
        <g clipPath="url(#earthClip)">
          {activeEvent && pR > 1 && (
            <circle
              cx={hypoX}
              cy={hypoY}
              r={pR}
              fill="rgba(56, 189, 248, 0.08)"
              stroke="#38bdf8"
              strokeWidth="1.4"
              strokeOpacity="0.85"
            />
          )}
          {activeEvent && sR > 1 && (
            <circle
              cx={hypoX}
              cy={hypoY}
              r={sR}
              fill="rgba(239, 68, 68, 0.14)"
              stroke="#f97316"
              strokeWidth="1.9"
              strokeOpacity="0.9"
            />
          )}
        </g>

        {/* Epicenter surface X */}
        <g transform={`translate(${hypoX}, ${surfaceY - 2})`}>
          <line x1="-3.5" y1="-3.5" x2="3.5" y2="3.5" stroke="#ef4444" strokeWidth="1.6" />
          <line x1="3.5" y1="-3.5" x2="-3.5" y2="3.5" stroke="#ef4444" strokeWidth="1.6" />
        </g>

        {/* Hypocenter core circle */}
        <circle
          cx={hypoX}
          cy={hypoY}
          r={Math.max(3, Math.min(7.5, magnitude * 0.72))}
          fill="#ef4444"
          fillOpacity="0.3"
          stroke="#f59e0b"
          strokeWidth="1.6"
        />
        <circle cx={hypoX} cy={hypoY} r="2" fill="#fef3c7" />
      </svg>
    </div>
  );
};
