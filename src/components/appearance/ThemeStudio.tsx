import { useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Heart,
  MessageCircle,
  Plus,
  Sparkles,
} from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import {
  APPEARANCE_THEMES,
  getAppearanceTheme,
  themePreviewStyle,
  type ThemeId,
} from "@/theme/themes";
import ThemeArtwork from "./ThemeArtwork";
import { THEME_SIGNATURES } from "@/theme/signatures";
import { useMotionPreference } from "./useMotionPreference";
import ThemeMotionPreview from "./ThemeMotionPreview";
import "./theme-studio.css";

const FILTERS = [
  { id: "all", label: "All themes", count: APPEARANCE_THEMES.length },
  {
    id: "character",
    label: "Pop culture",
    count: APPEARANCE_THEMES.filter((theme) => theme.category === "character")
      .length,
  },
  {
    id: "colour",
    label: "Colour studies",
    count: APPEARANCE_THEMES.filter((theme) => theme.category === "colour")
      .length,
  },
] as const;

function WorkspacePreview() {
  return (
    <div className="edition-workspace-preview" aria-hidden="true">
      <div className="edition-preview-top">
        <b>hivez.</b>
        <span />
        <i />
        <i />
      </div>
      <div className="edition-preview-body">
        <div className="edition-preview-rail">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="edition-preview-feed">
          <div className="edition-preview-greeting">
            <span>Your little corner.</span>
            <Plus size={12} />
          </div>
          <div className="edition-preview-post">
            <span className="edition-preview-avatar" />
            <div>
              <b>Preview appearance options for Hivez.</b>
              <span>Small acts. Shared possibilities.</span>
            </div>
          </div>
          <div className="edition-preview-picture">
            <span />
            <span />
            <span />
          </div>
          <div className="edition-preview-actions">
            <Heart size={11} />
            <MessageCircle size={11} />
            <span>Preview</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ThemeStudio() {
  const {
    appearanceTheme,
    setAppearanceTheme,
    resolvedTheme,
    themeDetails,
    themeEffects,
    reducedMotion,
    highContrast,
  } = useTheme();
  const [previewId, setPreviewId] = useState<ThemeId>(appearanceTheme);
  const [filter, setFilter] = useState<"all" | "character" | "colour">("all");
  const [announcement, setAnnouncement] = useState("");
  const previewTrigger = useRef<HTMLButtonElement>(null);
  const preview = getAppearanceTheme(previewId);
  const motionBlocked = useMotionPreference() || reducedMotion || highContrast;
  const signature = THEME_SIGNATURES[previewId];
  const applied = previewId === appearanceTheme;
  const mode = applied ? resolvedTheme : preview.preferredMode;
  const visible = APPEARANCE_THEMES.filter(
    (item) => filter === "all" || item.category === filter,
  );
  function restoreKeyboardFocus(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0)
      queueMicrotask(() => {
        if (previewTrigger.current?.isConnected)
          previewTrigger.current.focus({ preventScroll: true });
      });
  }
  function applyTheme(event: MouseEvent<HTMLButtonElement>) {
    setAppearanceTheme(previewId);
    setAnnouncement(`${preview.name} applied. Saved on this device.`);
    restoreKeyboardFocus(event);
  }

  return (
    <section className="theme-studio" aria-label="Theme collection">
      <div className="edition-intro">
        <span>
          <Sparkles size={13} /> THE HIVEZ COLLECTION
        </span>
        <small>{APPEARANCE_THEMES.length} ways to feel at home</small>
      </div>
      <div
        className="edition-feature"
        style={themePreviewStyle(preview[mode])}
        data-preview-theme={preview.id}
      >
        <div className="edition-feature-copy">
          <span className="edition-feature-kicker">
            YOUR SPACE. YOUR PERSONALITY.
          </span>
          <h2>
            Same hive.
            <br />
            <em>New feeling.</em>
          </h2>
          <div className="edition-feature-description" key={preview.id}>
            <h3>
              {preview.name}
              <span>{mode === "dark" ? "After dark" : "Daylight"}</span>
            </h3>
            <p>{preview.story}</p>
          </div>
          <button
            className="edition-apply"
            type="button"
            onClick={applyTheme}
            disabled={applied}
            aria-label={
              applied
                ? `${preview.name} is your current theme`
                : `Apply ${preview.name} theme`
            }
          >
            {applied ? (
              <>
                <Check size={15} /> Your current theme
              </>
            ) : (
              <>
                Make it mine <ArrowUpRight size={16} />
              </>
            )}
          </button>
          <span className="edition-saved-note">
            {applied
              ? "Saved on this device"
              : "Previewing · Apply to change your space"}
          </span>
        </div>
        <div className="edition-feature-scene">
          <span className="edition-scene-orbit" />
          <ThemeArtwork motif={preview.motif} className="edition-feature-art" />
          <WorkspacePreview />
          <span className="edition-scene-caption">
            A little look at your next atmosphere <ArrowDown size={11} />
          </span>
        </div>
      </div>
      <div className="edition-signature-lab">
        <span className="edition-signature-icon" aria-hidden="true">
          <Sparkles size={20} />
        </span>
        <div>
          <span className="edition-eyebrow">THE SIGNATURE DETAIL</span>
          <h3>{signature.name}</h3>
          <p>{signature.description}</p>
        </div>
        <button
          type="button"
          data-theme-detail-demo={previewId}
          data-demo-mode={mode}
          disabled={!themeDetails || !themeEffects.taps || motionBlocked}
          aria-label={`Try ${preview.name} signature effect`}
        >
          {!themeDetails || !themeEffects.taps ? (
            "Details paused"
          ) : motionBlocked ? (
            "Motion reduced"
          ) : (
            <>
              Try it <Sparkles size={13} />
            </>
          )}
        </button>
      </div>
      <ThemeMotionPreview theme={previewId} mode={mode} />
      <div className="edition-library-heading">
        <div>
          <span className="edition-eyebrow">PICK YOUR PERSONALITY</span>
          <h3>A small change of scenery.</h3>
        </div>
        <span>Every theme has a light & dark side.</span>
      </div>
      <div className="edition-filters" role="group" aria-label="Filter themes">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
            <span>{item.count}</span>
          </button>
        ))}
      </div>
      <div className="edition-grid" role="group" aria-label="Preview a theme">
        {visible.map((item) => {
          const current = item.id === appearanceTheme;
          return (
            <button
              key={item.id}
              type="button"
              className="edition-card"
              aria-pressed={previewId === item.id}
              aria-label={`Preview ${item.name}${current ? ", current theme" : ""}`}
              onClick={(event) => {
                previewTrigger.current = event.currentTarget;
                setPreviewId(item.id);
                setAnnouncement(
                  `Previewing ${item.name}. Choose Make it mine to apply.`,
                );
              }}
            >
              <span
                className="edition-card-poster"
                style={themePreviewStyle(item[item.preferredMode])}
                data-motif={item.motif}
              >
                <span className="edition-card-number">
                  {String(APPEARANCE_THEMES.indexOf(item) + 1).padStart(2, "0")}{" "}
                  / HIVEZ
                </span>
                {current && (
                  <span className="edition-current">
                    <Check size={10} /> In use
                  </span>
                )}
                <ThemeArtwork motif={item.motif} />
                <span className="edition-card-title">{item.name}</span>
                <span className="edition-card-swatches">
                  {[
                    item[item.preferredMode].accent,
                    item[item.preferredMode].secondary,
                    item[item.preferredMode].text,
                  ].map((color, i) => (
                    <i key={i} style={{ background: color }} />
                  ))}
                </span>
              </span>
              <span className="edition-card-caption">
                <span>
                  {item.subtitle}
                  <small className="edition-card-signature">
                    {THEME_SIGNATURES[item.id].name}
                  </small>
                </span>
                <span className="edition-select-indicator">
                  {previewId === item.id ? (
                    <Check size={12} />
                  ) : (
                    <ArrowUpRight size={13} />
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="edition-collection-note">
        Original graphic motifs. Carefully paired colours. Always your Hivez.
        <br />
        Pop culture editions are character inspired palettes.
      </p>
      {!applied &&
        createPortal(
          <div
            className="edition-preview-dock"
            aria-label="Theme preview controls"
          >
            <span
              className="edition-dock-swatch"
              style={{ background: preview[mode].accent }}
            />
            <span>
              <small>PREVIEWING</small>
              <strong>{preview.name}</strong>
            </span>
            <button
              type="button"
              onClick={(event) => {
                setPreviewId(appearanceTheme);
                setAnnouncement("Theme preview cancelled.");
                restoreKeyboardFocus(event);
              }}
              aria-label="Cancel theme preview"
            >
              Cancel
            </button>
            <button
              type="button"
              className="edition-dock-apply"
              onClick={applyTheme}
              aria-label={`Apply ${preview.name} from preview`}
            >
              Apply theme <ArrowUpRight size={14} />
            </button>
          </div>,
          document.querySelector(".hv-app") || document.body,
        )}
      <p className="edition-announcement" role="status" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}
