import type { CSSProperties } from "react";

const places = [
  [120, 35],
  [166, 63],
  [166, 117],
  [120, 145],
  [74, 117],
  [74, 63],
];
/** Neighbours finding a common centre; uses the existing Hivez brand geometry. */
export default function HivezConnectionLoader() {
  return (
    <svg
      className="theme-scene hivez-connection-loader"
      viewBox="0 0 240 180"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        cx="120"
        cy="90"
        r="55"
        stroke="var(--edition-border)"
        strokeWidth=".8"
        strokeDasharray="1 6"
      />
      {places.map(([x, y], i) => (
        <g key={i} style={{ "--node-i": i } as CSSProperties}>
          <path
            className="connection-thread"
            d={`M${x} ${y}Q120 90 120 90`}
            stroke="var(--edition-accent)"
            strokeWidth="1"
            pathLength="1"
          />
          <circle
            className="connection-halo"
            cx={x}
            cy={y}
            r="9"
            stroke="var(--edition-accent)"
            strokeWidth=".8"
          />
          <circle
            className="connection-node"
            cx={x}
            cy={y}
            r="3.5"
            fill="var(--edition-accent)"
          />
        </g>
      ))}
      <g className="connection-centre">
        <circle cx="120" cy="90" r="23" fill="var(--edition-bg)" />
        <g transform="translate(103.5 74.5)">
          <path d="m9 0 9 5v10l-9 5-9-5V5Z" fill="var(--edition-text)" />
          <path d="m9 11 9 5v10l-9 5-9-5V16Z" fill="var(--edition-text)" />
          <path d="m24 5.5 9 5v10l-9 5-9-5v-10Z" fill="var(--edition-accent)" />
        </g>
      </g>
    </svg>
  );
}
