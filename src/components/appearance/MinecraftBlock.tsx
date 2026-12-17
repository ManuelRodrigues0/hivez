import "./minecraft.css";

/** Shared grass-block geometry for the collection, loader and tap signature. */
export default function MinecraftBlock({ x = 0, y = 0, scale = 1 }: { x?: number; y?: number; scale?: number }) {
  return (
    <g className="mc-block" transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="m-40 0 40 24v46l-40-24Z" fill="#806049" />
      <path d="m0 24 40-24v46L0 70Z" fill="#604a3c" />
      <path d="m-40 0 40 24 40-24L0-24Z" fill="#81ad57" />
      <g fill="#9cc776">
        <path d="m-24-3 8-5 8 5-8 5Zm24-14 8-5 8 5-8 5Zm8 24 8-5 8 5-8 5Z" />
      </g>
      <g fill="#659146">
        <path d="m-8-3 8-5 8 5-8 5Zm24-4 8-5 8 5-8 5Zm-24 20 8-5 8 5-8 5Z" />
      </g>
      <path d="m-40 0 40 24v11l-8-5v5l-8-5v-6l-8-5v5l-8-5v-6l-8-5Z" fill="#5f8b42" />
      <path d="m0 24 40-24v10l-8 5v6l-8 5v-6l-8 5v6l-8 5v-6l-8 5Z" fill="#48723a" />
      <g fill="#a28260" opacity=".7">
        <path d="m-33 24 8 5v6l-8-5Zm17 22 8 5v6l-8-5Zm-20-7 5 3v5l-5-3Z" />
      </g>
      <g fill="#947457" opacity=".7">
        <path d="m8 42 8-5v6l-8 5Zm17-10 8-5v7l-8 5Zm-1 19 6-4v5l-6 4Z" />
      </g>
      <path d="m-40 0 40 24 40-24M0 24v46" stroke="#f7ffe8" strokeOpacity=".16" strokeWidth="1.2" />
      <path d="m-40 46 40 24 40-24" stroke="#17221e" strokeOpacity=".22" />
    </g>
  );
}
