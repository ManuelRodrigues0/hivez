import type { CSSProperties } from "react";
import type { ThemeId } from "@/theme/themes";
import ThemeScene from "./ThemeScene";
import HivezTapSignature from "./HivezTapSignature";

const offsets = [
  [-36, -24],
  [30, -34],
  [-20, 28],
  [36, 22],
  [-3, -43],
  [10, 41],
];
const pieceStyle = (i: number, x = 0, y = 0) =>
  ({ "--piece": i, "--dx": `${x}px`, "--dy": `${y}px` }) as CSSProperties;

/** Small original vector responses, shared by actual actions and the demo. */
export default function ThemeDetailGlyph({ theme }: { theme: ThemeId }) {
  if (theme === "hivez") return <HivezTapSignature />;
  if (theme === "spider-man" || theme === "aurora")
    return (
      <ThemeScene theme={theme} mode="detail" className="theme-detail-glyph" />
    );
  return (
    <svg
      className="theme-detail-glyph"
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {theme === "hello-kitty" && (
        <>
          <g className="fx-ribbon" fill="currentColor">
            <path d="M76 76q-31-30-33-6t33 17m8-11q31-30 33-6T84 87" />
            <circle
              cx="80"
              cy="81"
              r="8"
              fill="var(--edition-surface)"
              stroke="currentColor"
              strokeWidth="4"
            />
          </g>
          {offsets.slice(0, 4).map(([x, y], i) => (
            <path
              key={i}
              className="fx-float"
              style={pieceStyle(i, x, y)}
              d="M80 79c-11-11-19 5 0 15 19-10 11-26 0-15Z"
              fill={i % 2 ? "var(--edition-secondary)" : "currentColor"}
            />
          ))}
        </>
      )}
      {theme === "batman" && (
        <g className="fx-signal">
          <path d="m80 138-42-77h84Z" fill="currentColor" opacity=".12" />
          <ellipse
            cx="80"
            cy="57"
            rx="43"
            ry="27"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M49 53q15 3 21-5l6 9 4-16 5 16 6-9q7 8 20 5-3 19-17 14l-14 12-14-12q-14 5-17-14Z"
            fill="currentColor"
          />
          <path d="M41 90h-9m96 0h-9" stroke="currentColor" />
        </g>
      )}
      {theme === "kuromi" && (
        <>
          <path
            className="fx-moon"
            d="M90 50a31 31 0 1 0 23 51A32 32 0 0 1 90 50Z"
            fill="currentColor"
            opacity=".8"
          />
          {offsets.slice(0, 4).map(([x, y], i) => (
            <path
              key={i}
              className="fx-wink"
              style={pieceStyle(i, x, y)}
              d="m80 73 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"
              fill="var(--edition-secondary)"
            />
          ))}
        </>
      )}
      {theme === "matrix" && (
        <g
          className="fx-code"
          fill="currentColor"
          fontSize="9"
          fontFamily="monospace"
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <text
              className="fx-code-column"
              key={i}
              x={45 + i * 17}
              y={30 + (i % 2) * 12}
              style={pieceStyle(i)}
            >
              {["01", "10", "::", "01", "//"].map((s, j) => (
                <tspan key={j} x={45 + i * 17} dy="15" opacity={1 - j * 0.15}>
                  {s}
                </tspan>
              ))}
            </text>
          ))}
        </g>
      )}
      {theme === "minecraft" && (
        <>
          {offsets.map(([x, y], i) => (
            <g key={i} className="fx-block" style={pieceStyle(i, x, y)}>
              <path
                d="m80 70 12 7v14l-12 7-12-7V77Z"
                fill={i % 2 ? "var(--edition-secondary)" : "currentColor"}
              />
              <path
                d="m68 77 12 7 12-7m-12 7v14"
                stroke="var(--edition-bg)"
                strokeWidth="1.5"
              />
            </g>
          ))}
          <path
            className="fx-pixel-spark"
            d="M76 58h8v13h13v8H84v13h-8V79H63v-8h13Z"
            fill="currentColor"
          />
        </>
      )}
      {theme === "matcha" && (
        <g className="fx-sprout" stroke="currentColor" strokeWidth="1.4">
          <path d="M80 116V72" />
          <path
            className="fx-leaf fx-leaf-left"
            d="M80 91Q45 98 43 62Q80 63 80 91Z"
            fill="currentColor"
            fillOpacity=".2"
          />
          <path
            className="fx-leaf fx-leaf-right"
            d="M80 78Q82 43 116 44Q115 78 80 78Z"
            fill="currentColor"
            fillOpacity=".35"
          />
        </g>
      )}
      {theme === "ocean" && (
        <g stroke="currentColor" strokeWidth="1.5">
          {[0, 1, 2].map((i) => (
            <circle
              className="fx-ripple"
              key={i}
              cx="80"
              cy="80"
              r="30"
              style={pieceStyle(i)}
            />
          ))}
        </g>
      )}
      {theme === "terracotta" && (
        <g className="fx-sun" stroke="currentColor" strokeWidth="1.4">
          <circle
            cx="80"
            cy="80"
            r="20"
            fill="currentColor"
            fillOpacity=".12"
          />
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              className="fx-ray"
              d="M80 48V35"
              transform={`rotate(${i * 30} 80 80)`}
              style={pieceStyle(i)}
            />
          ))}
        </g>
      )}
      {theme === "lavender" && (
        <g className="fx-flower">
          {Array.from({ length: 6 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 60} 80 80)`}>
              <ellipse
                className="fx-petal"
                cx="80"
                cy="62"
                rx="12"
                ry="23"
                style={pieceStyle(i)}
                fill="currentColor"
                fillOpacity=".12"
                stroke="currentColor"
              />
            </g>
          ))}
          <circle
            className="fx-flower-heart"
            cx="80"
            cy="80"
            r="8"
            fill="var(--edition-secondary)"
          />
        </g>
      )}
      {theme === "espresso" && (
        <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              className="fx-steam"
              style={pieceStyle(i)}
              d={`M${66 + i * 14} 110q-14-16 0-31t0-30`}
            />
          ))}
          <ellipse
            className="fx-coffee-ring"
            cx="80"
            cy="116"
            rx="34"
            ry="7"
            opacity=".35"
          />
        </g>
      )}
    </svg>
  );
}
