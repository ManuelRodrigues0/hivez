import { motion, useInView, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { useTheme } from "@/context/ThemeContext";
import { MOTION } from "@/theme/motion";

function subscribeVisibility(update: () => void) {
  document.addEventListener("visibilitychange", update);
  return () => document.removeEventListener("visibilitychange", update);
}

function getDocumentVisibility() {
  return !document.hidden;
}

function getServerVisibility() {
  return true;
}

/** Word-by-word mask reveal, the kinetic editorial headline treatment. */
export function AnimatedHeading({
  text,
  className = "",
  delay = 0,
  as = "h2",
}: {
  text: string;
  className?: string;
  delay?: number;
  as?: "h1" | "h2" | "h3";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-12% 0px" });
  const systemReducedMotion = useReducedMotion();
  const { reducedMotion: appReducedMotion } = useTheme();
  const shouldReduceMotion = systemReducedMotion || appReducedMotion;
  const Tag = motion[as];
  const words = text.split(" ");

  return (
    <div ref={ref}>
      <Tag className={className} aria-label={text}>
        {words.map((word, i) => (
          <span
            key={`${word}-${i}`}
            className="inline-block overflow-hidden pb-[0.08em] align-bottom"
          >
            <motion.span
              aria-hidden="true"
              className="inline-block"
              initial={shouldReduceMotion ? false : { y: "110%", rotate: 2 }}
              animate={shouldReduceMotion || inView ? { y: "0%", rotate: 0 } : { y: "110%", rotate: 2 }}
              transition={{
                duration: shouldReduceMotion ? 0 : MOTION.duration.surface,
                delay: shouldReduceMotion ? 0 : delay + i * 0.025,
                ease: MOTION.easing.enter,
              }}
            >
              {word}
              {i < words.length - 1 ? "\u00A0" : ""}
            </motion.span>
          </span>
        ))}
      </Tag>
    </div>
  );
}

export function Reveal({
  children,
  delay = 0,
  y = 28,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-8% 0px" });
  const systemReducedMotion = useReducedMotion();
  const { reducedMotion: appReducedMotion } = useTheme();
  const shouldReduceMotion = systemReducedMotion || appReducedMotion;

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={shouldReduceMotion ? false : { opacity: 0, y: Math.min(y, MOTION.distance.reveal) }}
      animate={shouldReduceMotion || inView
        ? { opacity: 1, y: 0 }
        : { opacity: 0, y: Math.min(y, MOTION.distance.reveal) }}
      transition={{
        duration: shouldReduceMotion ? 0 : MOTION.duration.standard,
        delay: shouldReduceMotion ? 0 : delay,
        ease: MOTION.easing.enter,
      }}
    >
      {children}
    </motion.div>
  );
}

export function Marquee({
  items,
  reverse = false,
}: {
  items: string[];
  reverse?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "100px" });
  const documentVisible = useSyncExternalStore(subscribeVisibility, getDocumentVisibility, getServerVisibility);
  const row = [...items, ...items];
  const systemReducedMotion = useReducedMotion();
  const { reducedMotion: appReducedMotion } = useTheme();
  const shouldReduceMotion = systemReducedMotion || appReducedMotion;
  const shouldPlay = inView && documentVisible && !shouldReduceMotion;
  const visibleItems = shouldReduceMotion ? items : row.concat(row);
  return (
    <div ref={ref} className="relative flex overflow-hidden py-6">
      <motion.div
        className="flex shrink-0 items-center gap-10 pr-10"
        animate={shouldPlay ? { x: reverse ? ["-50%", "0%"] : ["0%", "-50%"] } : { x: 0 }}
        transition={shouldPlay ? { duration: 26, ease: "linear", repeat: Infinity } : { duration: 0 }}
      >
        {visibleItems.map((item, i) => (
          <span
            key={`${item}-${i}`}
            className="flex items-center gap-10 whitespace-nowrap font-display text-3xl uppercase tracking-tight text-foreground/70 md:text-5xl"
          >
            {item}
            <span className="inline-block size-2 rounded-full bg-accent" />
          </span>
        ))}
      </motion.div>
    </div>
  );
}

/** Slow vertical parallax for media blocks. */
export function Parallax({
  children,
  distance = 60,
  className = "",
}: {
  children: ReactNode;
  distance?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const inView = useInView(ref, { margin: "12%" });
  const y = useTransform(scrollYProgress, [0, 1], [distance, -distance]);
  const systemReducedMotion = useReducedMotion();
  const { reducedMotion: appReducedMotion } = useTheme();
  const shouldReduceMotion = systemReducedMotion || appReducedMotion;

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y: shouldReduceMotion || !inView ? 0 : y }}>{children}</motion.div>
    </div>
  );
}
