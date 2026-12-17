import { Maximize2, Minimize2, X } from "lucide-react";
import ContextualHelp from "@/components/common/ContextualHelp";

interface Props {
  count: number;
  onClose: () => void;
  expanded?: boolean;
  onToggleExpand?: () => void;
}

export default function CommentHeader({
  count,
  onClose,
  expanded = false,
  onToggleExpand,
}: Props) {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800 dark:border-zinc-800 border-zinc-200 bg-white dark:bg-black/95 backdrop-blur-xl">

      <div className="flex justify-center pt-3">
        <div className="h-1.5 w-12 rounded-full bg-zinc-300 dark:bg-zinc-600" />
      </div>

      <div className="relative flex items-center justify-center px-5 py-4">
        <div className="text-center">

          <h2 id="hv-comments-title" className="text-lg font-bold text-zinc-900 dark:text-white">
            Comments
          </h2>

          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {count} {count === 1 ? "comment" : "comments"}
          </p>

        </div>

        <div className="absolute right-5 flex items-center gap-1">
          <ContextualHelp topic="comments" />
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={expanded ? "Collapse comments" : "Expand comments"}
            aria-expanded={expanded}
            className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-zinc-100 dark:hover:bg-zinc-800 active:scale-95"
          >
            {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-zinc-100 dark:hover:bg-zinc-800 active:scale-95"
          >
            <X size={19} className="text-zinc-900 dark:text-white" />
          </button>
        </div>

      </div>

    </header>
  );
}
