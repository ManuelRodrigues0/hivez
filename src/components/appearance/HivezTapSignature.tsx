import type { CSSProperties } from "react";
import "./hivez-tap.css";

const pollen = [
  { x: -24, y: -20, delay: "65ms", radius: 2.2 },
  { x: 27, y: -12, delay: "105ms", radius: 1.7 },
  { x: 12, y: 26, delay: "145ms", radius: 2 },
];

/** One small flight of pollen at the point of action. No mascot artwork. */
export default function HivezTapSignature() {
  return (
    <svg
      className="theme-detail-glyph hivez-tap-signature"
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        className="hivez-tap-seed"
        cx="50"
        cy="50"
        r="5"
        fill="var(--edition-secondary)"
      />
      <path
        className="hivez-tap-flight"
        d="M50 50C39 31 25 34 29 47C34 65 65 69 72 52C80 33 62 25 53 39C44 53 43 67 29 70"
        pathLength="1"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        className="hivez-tap-echo"
        d="M31 56C40 68 58 73 68 65"
        pathLength="1"
        stroke="var(--edition-secondary)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {pollen.map(({ x, y, delay, radius }, index) => (
        <circle
          key={index}
          className="hivez-tap-pollen"
          cx="50"
          cy="50"
          r={radius}
          fill={index === 1 ? "currentColor" : "var(--edition-secondary)"}
          style={
            {
              "--pollen-x": `${x}px`,
              "--pollen-y": `${y}px`,
              animationDelay: delay,
            } as CSSProperties
          }
        />
      ))}
    </svg>
  );
}
