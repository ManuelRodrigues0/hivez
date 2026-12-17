import type { Variants } from "motion/react";

/** Shared timing, curves, and distances for Hivez interface motion. */
export const MOTION = {
  duration: {
    instant: 0.1,
    quick: 0.15,
    standard: 0.22,
    page: 0.24,
    surface: 0.3,
    theme: 0.52,
    illustration: 0.9,
  },
  easing: {
    standard: [0.2, 0, 0, 1] as const,
    enter: [0.16, 1, 0.3, 1] as const,
    exit: [0.4, 0, 1, 1] as const,
  },
  distance: {
    nudge: 2,
    reveal: 8,
  },
  spring: {
    press: { type: "spring" as const, stiffness: 520, damping: 32, mass: 0.7 },
  },
} as const;

/** Reusable pose-to-pose variants for compact UI surfaces, not page choreography. */
export const motionVariants = {
  popover: {
    hidden: { opacity: 0, y: MOTION.distance.nudge, scale: 0.985 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: MOTION.duration.standard, ease: MOTION.easing.enter },
    },
    exit: {
      opacity: 0,
      y: MOTION.distance.nudge,
      scale: 0.99,
      transition: { duration: MOTION.duration.quick, ease: MOTION.easing.exit },
    },
  },
  surface: {
    hidden: { opacity: 0, y: MOTION.distance.reveal },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: MOTION.duration.surface, ease: MOTION.easing.enter },
    },
    exit: {
      opacity: 0,
      y: MOTION.distance.nudge,
      transition: { duration: MOTION.duration.quick, ease: MOTION.easing.exit },
    },
  },
} satisfies Record<string, Variants>;
