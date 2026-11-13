import { useRef, useState } from "react";
import { Play, X } from "lucide-react";
import HivezLoader from "@/components/common/HivezLoader";
import { useTheme } from "@/context/ThemeContext";
import {
  getAppearanceTheme,
  themePreviewStyle,
  type ThemeId,
  type ColorMode,
} from "@/theme/themes";

export default function ThemeMotionPreview({
  theme,
  mode,
}: {
  theme: ThemeId;
  mode: ColorMode;
}) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const edition = getAppearanceTheme(theme);
  const { themeDetails, themeEffects } = useTheme();
  return (
    <>
      <div className="edition-motion-preview">
        <div>
          <strong>A little personality, even while you wait.</strong>
          <p>
            {themeDetails && themeEffects.loaders
              ? `${edition.name}'s own loading animation, used throughout your space.`
              : "Themed loaders are off. Your simple loading status is still available."}
          </p>
        </div>
        <button
          type="button"
          ref={trigger}
          onClick={() => {
            setOpen(true);
            dialog.current?.showModal();
          }}
          aria-label={`Preview ${edition.name} loader`}
        >
          <Play size={13} /> Preview loader
        </button>
      </div>
      <dialog
        ref={dialog}
        className="theme-loader-dialog"
        aria-label={`${edition.name} loader preview`}
        style={themePreviewStyle(edition[mode])}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <header>
          <strong>{edition.name} / loading study</strong>
          <button
            type="button"
            aria-label="Close loader preview"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </header>
        <div className="theme-loader-preview-stage">
          {open && (
            <HivezLoader
              themeOverride={theme}
              modeOverride={mode}
              size="lg"
              label="Loader preview"
            />
          )}
        </div>
        <p>
          A preview of the real loading state. Your motion preferences apply
          here, too.
        </p>
      </dialog>
    </>
  );
}
