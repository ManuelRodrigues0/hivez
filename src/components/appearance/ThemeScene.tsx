import { useId, type CSSProperties } from "react";
import type { ThemeId } from "@/theme/themes";
import { WEB_RINGS, WEB_SPOKES } from "@/theme/webGeometry";

const delay = (index: number) => ({ "--scene-i": index }) as CSSProperties;
const blocks = [
  [96, 108],
  [120, 122],
  [144, 108],
  [120, 94],
  [96, 80],
  [144, 80],
  [120, 66],
];

/** Original animated illustrations. Geometry is shared by loaders and quiet art. */
export default function ThemeScene({
  theme,
  mode = "illustration",
  className = "",
}: {
  theme: ThemeId;
  mode?: "loader" | "detail" | "illustration";
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 240 180"
      className={`theme-scene ${className}`}
      data-scene={theme}
      data-scene-mode={mode}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="1" y2="0">
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".2" stopColor="white" />
          <stop offset=".8" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}-curtain-mask`}>
          <rect
            x="20"
            y="10"
            width="200"
            height="150"
            fill={`url(#${id}-fade)`}
          />
        </mask>
        <filter id={`${id}-soft`} x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation="1.15" />
        </filter>
        <linearGradient id={`${id}-curtain`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--edition-secondary)" stopOpacity="0" />
          <stop
            offset=".45"
            stopColor="var(--edition-accent)"
            stopOpacity=".16"
          />
          <stop
            offset=".8"
            stopColor="var(--edition-accent)"
            stopOpacity=".7"
          />
          <stop offset="1" stopColor="var(--edition-accent)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-violet`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--edition-secondary)" stopOpacity="0" />
          <stop
            offset=".65"
            stopColor="var(--edition-secondary)"
            stopOpacity=".32"
          />
          <stop
            offset="1"
            stopColor="var(--edition-secondary)"
            stopOpacity="0"
          />
        </linearGradient>
        <linearGradient id={`${id}-ocean`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--edition-accent)" stopOpacity=".8" />
          <stop
            offset="1"
            stopColor="var(--edition-secondary)"
            stopOpacity=".12"
          />
        </linearGradient>
        <clipPath id={`${id}-orb`}>
          <circle cx="120" cy="91" r="48" />
        </clipPath>
      </defs>
      {theme === "spider-man" && (
        <>
          <g stroke="var(--edition-text)" strokeWidth=".7" opacity=".18">
            {[...WEB_SPOKES, ...WEB_RINGS].map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
          <g
            className="scene-web"
            stroke="var(--edition-text)"
            strokeWidth="1.15"
            opacity=".8"
            strokeLinecap="round"
          >
            {WEB_SPOKES.map((d, i) => (
              <path
                key={i}
                d={d}
                className="scene-web-spoke"
                pathLength="1"
                style={delay(i)}
              />
            ))}
            {WEB_RINGS.map((d, i) => (
              <path
                key={i}
                d={d}
                className="scene-web-ring"
                pathLength="1"
                style={delay(i)}
              />
            ))}
          </g>
          {mode === "loader" && (
            <g className="scene-web-swing">
              <path
                d="M120 12v113"
                stroke="var(--edition-text)"
                strokeWidth="1.2"
              />
              <path
                d="M109 125q11-13 22 0l-3 14-8 7-8-7Z"
                fill="var(--edition-accent)"
              />
              <path d="m112 127 7 5q-6 5-7-5m16 0-7 5q6 5 7-5" fill="#fffaf7" />
            </g>
          )}
          <g
            className="scene-web-anchor"
            stroke="var(--edition-secondary)"
            strokeWidth="2"
          >
            <path d="M43 40V24h16m122 0h16v16M43 128v16h16m122 0h16v-16" />
          </g>
        </>
      )}
      {theme === "aurora" && (
        <>
          <g className="scene-sky" fill="var(--edition-text)" opacity=".45">
            {[
              [38, 42],
              [79, 23],
              [127, 32],
              [171, 18],
              [205, 47],
              [50, 108],
              [194, 112],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={i % 2 ? 1 : 1.5} />
            ))}
          </g>
          <g
            className="scene-curtains"
            mask={`url(#${id}-curtain-mask)`}
            filter={`url(#${id}-soft)`}
          >
            <path
              className="scene-curtain"
              style={delay(0)}
              d="M24 40C70 8 86 89 131 52S181 23 217 42L217 126C174 91 151 140 123 112S65 65 24 113Z"
              fill={`url(#${id}-curtain)`}
            />
            <path
              className="scene-curtain"
              style={delay(1)}
              d="M30 25C72 74 96 13 133 37S174 94 211 38L211 113C169 153 158 75 125 95S77 118 30 73Z"
              fill={`url(#${id}-violet)`}
            />
            <path
              className="scene-curtain"
              style={delay(2)}
              d="M24 60C67 27 89 119 131 81S183 53 217 65L217 139C180 113 157 164 123 131S69 95 24 133Z"
              fill={`url(#${id}-curtain)`}
              opacity=".75"
            />
            <path
              className="scene-aurora-edge"
              d="M24 113C65 65 92 111 123 112S174 91 217 126"
              stroke="var(--edition-accent)"
              strokeWidth=".8"
              opacity=".6"
            />
          </g>
          <path
            d="M22 152q48-22 83-9t61-4 52 13"
            stroke="var(--edition-secondary)"
            strokeWidth=".8"
            opacity=".25"
          />
        </>
      )}
      {theme === "hello-kitty" && (
        <>
          <g className="scene-bow" fill="var(--edition-accent)">
            <path d="M111 83C54 30 46 71 67 100q15 18 44-2m18-15c57-53 65-12 44 17q-15 18-44-2" />
            <path d="m113 100-18 34 23-9 10 11 7-37" opacity=".45" />
            <ellipse
              cx="120"
              cy="91"
              rx="14"
              ry="19"
              fill="var(--edition-bg)"
              stroke="var(--edition-accent)"
              strokeWidth="6"
            />
          </g>
          {[
            [65, 44],
            [177, 124],
            [169, 39],
          ].map(([x, y], i) => (
            <path
              key={i}
              className="scene-heart"
              style={delay(i)}
              d={`M${x} ${y}c-9-11-19 4 0 14 19-10 9-25 0-14Z`}
              fill="var(--edition-secondary)"
            />
          ))}
        </>
      )}
      {theme === "batman" && (
        <>
          <path
            d="M25 145v-35h20V91h19v35h19V77h15v49h31V99h18v26h22V78h16v48h20v-20h12v39Z"
            fill="var(--edition-secondary)"
            opacity=".2"
          />
          <g className="scene-bat-signal">
            <path
              d="m120 148-58-88h116Z"
              fill="var(--edition-accent)"
              opacity=".08"
            />
            <ellipse
              cx="120"
              cy="59"
              rx="49"
              ry="27"
              stroke="var(--edition-accent)"
              opacity=".5"
            />
            <path
              d="M87 55q15 4 21-5l6 9 6-15 6 15 6-9q7 9 21 5-4 21-19 15l-14 13-14-13q-15 6-19-15Z"
              fill="var(--edition-accent)"
            />
          </g>
        </>
      )}
      {theme === "kuromi" && (
        <>
          <g className="scene-lunar">
            <path
              d="M131 43a48 48 0 1 0 36 77 48 48 0 0 1-36-77Z"
              fill="var(--edition-accent)"
            />
            <path
              d="M90 117q14-12 27 0"
              stroke="var(--edition-bg)"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
          {[
            [63, 44],
            [172, 78],
            [163, 131],
          ].map(([x, y], i) => (
            <path
              key={i}
              className="scene-star"
              style={delay(i)}
              d={`m${x} ${y - 8} 3 6 7 2-7 3-3 7-2-7-7-3 7-2Z`}
              fill="var(--edition-secondary)"
            />
          ))}
        </>
      )}
      {theme === "matrix" && (
        <>
          <g
            fill="var(--edition-accent)"
            fontFamily="ui-monospace,monospace"
            fontSize="10"
          >
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <text
                key={i}
                className="scene-code-stream"
                x={65 + i * 21}
                y={35 + (i % 2) * 12}
                style={delay(i)}
              >
                {["01", "10", "//", "01", "::"].map((s, j) => (
                  <tspan key={j} x={65 + i * 21} dy="19" opacity={1 - j * 0.16}>
                    {s}
                  </tspan>
                ))}
              </text>
            ))}
          </g>
          <path
            d="M43 54V36h16m122 0h16v18M43 126v18h16m122 0h16v-18"
            stroke="var(--edition-secondary)"
            opacity=".6"
          />
        </>
      )}
      {theme === "minecraft" && (
        <>
          <path
            d="m65 129 55-31 55 31-55 31Z"
            fill="var(--edition-secondary)"
            opacity=".12"
          />
          {blocks.map(([x, y], i) => (
            <g key={i} className="scene-voxel" style={delay(i)}>
              <path
                d={`m${x} ${y - 14} 21 12v24l-21 12-21-12v-24Z`}
                fill={
                  i % 3 === 0
                    ? "var(--edition-secondary)"
                    : "var(--edition-accent)"
                }
              />
              <path
                d={`m${x - 21} ${y - 2} 21 12 21-12m-21 12v24`}
                stroke="var(--edition-bg)"
                strokeWidth="2"
              />
              <path
                d={`m${x - 20} ${y - 2} 20 11v22l-20-11Z`}
                fill="var(--edition-text)"
                opacity=".12"
              />
            </g>
          ))}
        </>
      )}
      {theme === "matcha" && (
        <>
          <path
            d="M82 104h70v11a27 27 0 0 1-27 27h-16a27 27 0 0 1-27-27Z"
            stroke="var(--edition-accent)"
            strokeWidth="2"
            fill="var(--edition-accent)"
            fillOpacity=".08"
          />
          <path
            d="M153 109q29-3 19 16-6 9-25 5M76 147h85"
            stroke="var(--edition-secondary)"
            strokeWidth="1.5"
          />
          <g className="scene-tea-leaf">
            <path
              d="M113 88q-42-1-35-42 38 2 35 42m5-18q-1-38 40-41-2 39-40 41Z"
              fill="var(--edition-accent)"
              fillOpacity=".18"
              stroke="var(--edition-accent)"
            />
            <path d="M117 95V64" stroke="var(--edition-accent)" />
          </g>
        </>
      )}
      {theme === "ocean" && (
        <>
          <circle
            cx="120"
            cy="91"
            r="48"
            stroke="var(--edition-accent)"
            opacity=".4"
          />
          <g clipPath={`url(#${id}-orb)`}>
            <g className="scene-sea-wave">
              <path
                d="M24 86q24-24 48 0t48 0 48 0 48 0 48 0v80H24Z"
                fill={`url(#${id}-ocean)`}
              />
              <path
                d="M24 103q24-24 48 0t48 0 48 0 48 0 48 0v60H24Z"
                fill="var(--edition-secondary)"
                opacity=".25"
              />
            </g>
          </g>
          <path
            className="scene-water-drop"
            d="M120 31q-16 18 0 22 16-4 0-22Z"
            fill="var(--edition-accent)"
          />
        </>
      )}
      {theme === "terracotta" && (
        <>
          <g className="scene-sundial">
            <circle
              cx="120"
              cy="85"
              r="31"
              fill="var(--edition-accent)"
              fillOpacity=".2"
              stroke="var(--edition-accent)"
            />
            {Array.from({ length: 12 }, (_, i) => (
              <path
                key={i}
                d="M120 42V29"
                transform={`rotate(${i * 30} 120 85)`}
                stroke="var(--edition-accent)"
                className="scene-sunray"
                style={delay(i)}
              />
            ))}
          </g>
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              d={`M58 ${143 + i * 7}q62-22 124 0`}
              stroke="var(--edition-secondary)"
              opacity=".35"
            />
          ))}
        </>
      )}
      {theme === "lavender" && (
        <>
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 45} 120 90)`}>
              <ellipse
                className="scene-flower-petal"
                style={delay(i)}
                cx="120"
                cy="66"
                rx="16"
                ry="32"
                fill="var(--edition-accent)"
                fillOpacity=".13"
                stroke="var(--edition-accent)"
              />
            </g>
          ))}
          <circle cx="120" cy="90" r="12" fill="var(--edition-secondary)" />
        </>
      )}
      {theme === "espresso" && (
        <>
          <path
            d="M84 101h67v20a25 25 0 0 1-25 25h-17a25 25 0 0 1-25-25Z"
            stroke="var(--edition-accent)"
            strokeWidth="2"
            fill="var(--edition-accent)"
            fillOpacity=".08"
          />
          <path
            d="M153 108q29-2 19 16-7 11-24 6m-76 22h95"
            stroke="var(--edition-secondary)"
            strokeWidth="1.5"
          />
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              className="scene-coffee-steam"
              style={delay(i)}
              d={`M${101 + i * 17} 87q-10-13 0-27t0-23`}
              stroke="var(--edition-accent)"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          ))}
        </>
      )}
      {theme === "hivez" && (
        <g stroke="var(--edition-accent)" strokeWidth="1.3">
          {[
            [120, 61],
            [147, 77],
            [147, 108],
            [120, 124],
            [93, 108],
            [93, 77],
          ].map(([x, y], i) => (
            <path
              key={i}
              className="scene-honey-cell"
              style={delay(i)}
              d="m0-18 16 9v18L0 18-16-9V-9Z"
              transform={`translate(${x} ${y})`}
              fill="var(--edition-accent)"
              fillOpacity=".07"
            />
          ))}
        </g>
      )}
    </svg>
  );
}
