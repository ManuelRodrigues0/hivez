/** A quick wingbeat and echo. Kept separate from Batman's arrival and loader. */
export default function BatmanTapSignature() {
  return (
    <svg
      className="theme-detail-glyph bat-tap-signature"
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g
        className="bat-echo"
        stroke="var(--edition-accent)"
        strokeWidth=".9"
        strokeLinecap="round"
      >
        <path d="M60 59a30 30 0 0 0 0 42m40-42a30 30 0 0 1 0 42" />
        <path d="M50 49a44 44 0 0 0 0 62m60-62a44 44 0 0 1 0 62" opacity=".5" />
      </g>
      <g className="bat-flight">
        <g className="bat-wingbeat" fill="var(--edition-accent)">
          <path d="M80 79 75 67l-5 9C58 78 45 67 34 63c5 17 8 27 18 34q5-11 14-4 6-11 14 9 8-20 14-9 9-7 14 4c10-7 13-17 18-34-11 4-24 15-36 13l-5-9Z" />
        </g>
      </g>
      <g
        className="bat-slipstream"
        stroke="var(--edition-accent)"
        strokeLinecap="round"
        opacity=".5"
      >
        <path d="m73 112-4 10m14-8-2 13m15-19-1 10" />
      </g>
    </svg>
  );
}
