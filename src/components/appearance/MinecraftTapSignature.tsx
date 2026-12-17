import MinecraftBlock from "./MinecraftBlock";

export default function MinecraftTapSignature() {
  return (
    <svg className="theme-detail-glyph mc-tap-signature" viewBox="0 0 160 160" fill="none" aria-hidden="true" focusable="false">
      <path className="mc-placement-ring" d="m80 101 39 22-39 22-39-22Z" stroke="var(--edition-accent)" strokeWidth="1.2" />
      <g className="mc-place-block"><MinecraftBlock x={80} y={61} scale={0.72} /></g>
      <g className="mc-diamond-glint">
        <path d="m116 39 7 7-7 11-7-11Z" fill="var(--edition-secondary)" />
        <path d="m109 46 7 2 7-2m-7-7v9l-3 5" stroke="#fff" strokeOpacity=".7" strokeWidth="1" />
        <path d="M125 34v6m-3-3h6" stroke="var(--edition-secondary)" strokeWidth="1.5" />
      </g>
      <g fill="var(--edition-accent)">
        <path className="mc-pixel mc-pixel-one" d="M35 84h5v5h-5Z" />
        <path className="mc-pixel mc-pixel-two" d="M119 91h4v4h-4Z" />
        <path className="mc-pixel mc-pixel-three" d="M52 44h4v4h-4Z" />
      </g>
    </svg>
  );
}
