import type { ThemeMotif } from "@/theme/themes";
import ThemeScene from "./ThemeScene";

/** Original vector motifs; no remote character artwork or additional mascots. */
export default function ThemeArtwork({
  motif,
  className = "",
}: {
  motif: ThemeMotif;
  className?: string;
}) {
  if (motif === "web" || motif === "aurora")
    return (
      <ThemeScene
        theme={motif === "web" ? "spider-man" : "aurora"}
        className={`theme-artwork ${className}`}
      />
    );
  return (
    <svg
      className={`theme-artwork ${className}`}
      viewBox="0 0 360 280"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {motif === "ribbon" && (
        <>
          <g stroke="currentColor" opacity=".22">
            {[72, 112, 152].map((r) => (
              <circle key={r} cx="180" cy="140" r={r} />
            ))}
          </g>
          <path
            d="M170 130C91 56 61 77 78 143C87 180 122 177 170 151M190 130C269 56 299 77 282 143C273 180 238 177 190 151"
            fill="currentColor"
          />
          <path
            d="M165 150L129 207L166 198L182 214L194 149"
            fill="currentColor"
            opacity=".75"
          />
          <ellipse
            cx="180"
            cy="140"
            rx="23"
            ry="28"
            fill="var(--edition-surface)"
            stroke="currentColor"
            strokeWidth="9"
          />
          <g fill="currentColor" opacity=".5">
            <path d="m80 55 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" />
            <path d="m288 198 4 11 11 4-11 4-4 11-4-11-11-4 11-4Z" />
          </g>
        </>
      )}
      {motif === "gotham" && (
        <>
          <path d="m181 58-93 180h186Z" fill="currentColor" opacity=".07" />
          <circle cx="181" cy="88" r="49" stroke="currentColor" opacity=".4" />
          <path
            d="M144 84q18 3 22-8l8 10 7-19 8 19 8-10q5 11 22 8-5 22-23 16l-15 12-15-12q-17 6-22-16Z"
            fill="currentColor"
          />
          <path
            d="M24 280V202h27v-22h29v44h19v-69l15-18 15 18v74h18v-36h29v18h32v-72l11-14 11 14v91h22v-45h22v-17h30v44h22v-53h24v122Z"
            fill="currentColor"
            opacity=".25"
          />
          <g stroke="var(--edition-bg)" strokeWidth="3" opacity=".6">
            <path d="M110 170v37m11-37v37m94-48v48m11-48v48M56 205h16m-16 12h16m198 2h24" />
          </g>
        </>
      )}
      {motif === "moon" && (
        <>
          <path
            d="M230 53a90 90 0 1 0 40 146 85 85 0 0 1-40-146Z"
            fill="currentColor"
            opacity=".8"
          />
          <path
            d="m238 90 5 16 17 5-17 5-5 17-5-17-17-5 17-5Zm49 66 4 12 12 4-12 4-4 12-4-12-12-4 12-4ZM100 42l4 12 12 4-12 4-4 12-4-12-12-4 12-4Z"
            fill="var(--edition-secondary)"
          />
          <path
            d="M148 207q23-24 43 0"
            stroke="var(--edition-bg)"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </>
      )}
      {motif === "code" && (
        <>
          <g
            fill="currentColor"
            fontFamily="monospace"
            fontSize="13"
            opacity=".45"
          >
            {Array.from({ length: 9 }, (_, i) => (
              <text
                key={i}
                x={34 + i * 35}
                y={40 + (i % 3) * 24}
                style={{ writingMode: "vertical-rl", letterSpacing: "12px" }}
              >
                {i % 2 ? "01 : 101 // 01" : "// 10 : 010 1"}
              </text>
            ))}
          </g>
          <path
            d="m143 102-37 38 37 38m74-76 37 38-37 38m-26-86-22 96"
            stroke="currentColor"
            strokeWidth="8"
            strokeLinecap="square"
          />
        </>
      )}
      {motif === "leaf" && (
        <>
          <path
            d="M99 229Q81 82 244 43Q285 189 99 229Z"
            fill="currentColor"
            opacity=".15"
          />
          <path
            d="M99 229Q156 178 244 43M146 180l-18-61m45 31 63-3m-40-35-6-33"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M99 229Q81 82 244 43Q285 189 99 229Z"
            stroke="currentColor"
          />
          <ellipse
            cx="177"
            cy="243"
            rx="100"
            ry="9"
            fill="currentColor"
            opacity=".07"
          />
        </>
      )}
      {motif === "wave" && (
        <>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <path
              key={i}
              d={`M-20 ${118 + i * 17}Q72 ${24 + i * 20} 180 ${124 + i * 12}T380 ${118 + i * 17}`}
              stroke="currentColor"
              opacity={0.14 + i * 0.08}
              strokeWidth={i === 7 ? 3 : 1.4}
            />
          ))}
          <circle
            cx="270"
            cy="58"
            r="22"
            fill="var(--edition-secondary)"
            opacity=".4"
          />
        </>
      )}
      {motif === "sun" && (
        <>
          <circle cx="180" cy="134" r="57" fill="currentColor" opacity=".75" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => (
            <path
              key={a}
              d="M180 45V24"
              stroke="currentColor"
              strokeWidth="2"
              transform={`rotate(${a} 180 134)`}
            />
          ))}
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              d={`M50 ${220 + i * 12}Q180 ${193 + i * 12} 310 ${220 + i * 12}`}
              stroke="currentColor"
              opacity=".4"
            />
          ))}
        </>
      )}
      {motif === "bloom" && (
        <>
          {Array.from({ length: 8 }, (_, i) => (
            <ellipse
              key={i}
              cx="180"
              cy="100"
              rx="26"
              ry="50"
              transform={`rotate(${i * 45} 180 140)`}
              stroke="currentColor"
              fill="currentColor"
              fillOpacity=".08"
            />
          ))}
          <circle
            cx="180"
            cy="140"
            r="22"
            fill="var(--edition-secondary)"
            opacity=".7"
          />
        </>
      )}
      {motif === "orbit" && (
        <>
          <circle cx="180" cy="140" r="64" fill="currentColor" opacity=".14" />
          {[0, 45, -45].map((a) => (
            <ellipse
              key={a}
              cx="180"
              cy="140"
              rx="125"
              ry="42"
              transform={`rotate(${a} 180 140)`}
              stroke="currentColor"
              opacity=".65"
            />
          ))}
          <circle cx="280" cy="88" r="9" fill="var(--edition-secondary)" />
        </>
      )}
      {motif === "hive" && (
        <>
          {[
            [180, 105],
            [120, 140],
            [240, 140],
            [180, 175],
          ].map(([x, y], i) => (
            <path
              key={i}
              d="m0-35 30 17.5v35L0 35-30 17.5v-35Z"
              transform={`translate(${x} ${y})`}
              stroke="currentColor"
              fill="currentColor"
              fillOpacity={i === 0 ? ".25" : ".08"}
            />
          ))}
        </>
      )}
      {motif === "voxel" && (
        <>
          <g
            fill="var(--edition-secondary)"
            stroke="var(--edition-bg)"
            strokeWidth="2"
          >
            <path d="M35 188h58v-36h59v-38h59v38h58v36h58v63H35Z" />
            <path
              d="M93 152v99m59-137v137m59-99v99m58-63v63M35 214h292"
              opacity=".45"
            />
          </g>
          <path
            d="M35 188h58v-36h59v-38h59v38h58v36h58v14h-72v-36h-58v-38h-31v38h-59v36H35Z"
            fill="currentColor"
          />
          <g fill="currentColor" opacity=".3">
            <rect x="52" y="225" width="12" height="12" />
            <rect x="172" y="190" width="12" height="12" />
            <rect x="289" y="226" width="12" height="12" />
          </g>
          <path d="M245 50h40v40h-40Z" fill="currentColor" opacity=".7" />
          <path
            d="M65 65h40V50h20v15h20v18H65Z"
            fill="var(--edition-text)"
            opacity=".15"
          />
          <path
            d="m181 45 20 12v23l-20 12-20-12V57Z"
            fill="currentColor"
            opacity=".6"
          />
          <path
            d="m161 57 20 12 20-12m-20 12v23"
            stroke="var(--edition-bg)"
            strokeWidth="2"
          />
        </>
      )}
    </svg>
  );
}
