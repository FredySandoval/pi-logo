import { type ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { type HeaderComponent } from "./header.js";
import { animations, type LogoAnimation } from "./logos/animations.js";
import { logos } from "./logos/logos.js";

export const STATIC_ANIMATION = animations.find((animation) => animation.id === "static");

const FALLBACK_ANIMATIONS = STATIC_ANIMATION ? [STATIC_ANIMATION] : animations;
const LOGO_DEMO_DEFAULT_SECONDS = 12;
const LOGO_DEMO_MAX_SECONDS = 6000;
const LOGO_DEMO_STEP_MS = 800;

export function randomIndex(items: readonly unknown[]): number {
  return Math.floor(Math.random() * items.length);
}

export function randomItem<T>(items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error("Cannot choose a random item from an empty array.");
  }

  return items[randomIndex(items)]!;
}

export function getCompatibleAnimations(logo: (typeof logos)[number]): LogoAnimation[] {
  const allowedAnimations = logo.allowedAnimations ?? [];

  if (allowedAnimations.length === 0) return FALLBACK_ANIMATIONS;
  if (allowedAnimations.includes("allowedAll")) return animations;

  const allowedAnimationIds = new Set(allowedAnimations);
  const compatibleAnimations = animations.filter((animation) => allowedAnimationIds.has(animation.id));

  return compatibleAnimations.length > 0 ? compatibleAnimations : FALLBACK_ANIMATIONS;
}

export function registerLogoDemoCommand(pi: ExtensionAPI, getActiveHeader: () => HeaderComponent | undefined): () => void {
  let logoDemoInterval: ReturnType<typeof setInterval> | undefined;
  let logoDemoTimeout: ReturnType<typeof setTimeout> | undefined;

  function stopLogoDemo(): void {
    if (logoDemoInterval) {
      clearInterval(logoDemoInterval);
      logoDemoInterval = undefined;
    }

    if (logoDemoTimeout) {
      clearTimeout(logoDemoTimeout);
      logoDemoTimeout = undefined;
    }
  }

  function showRandomLogoAnimation(): void {
    const logo = randomItem(logos);
    const animation = randomItem(getCompatibleAnimations(logo));
    getActiveHeader()?.setLogoAnimation(logo.lines, animation);
  }

  pi.registerCommand("logo-demo", {
    description: "Show random Pi logos and animations in the header",
    getArgumentCompletions: (prefix) => {
      const options = ["stop", "5", "10", "30", "60"];
      const filtered = options.filter((option) => option.startsWith(prefix));
      return filtered.length > 0 ? filtered.map((value) => ({ value, label: value })) : null;
    },
    handler: async (args, ctx) => {
      const trimmedArgs = args.trim();

      if (trimmedArgs === "stop") {
        stopLogoDemo();
        ctx.ui.notify("Logo demo stopped", "info");
        return;
      }

      if (!getActiveHeader()) {
        ctx.ui.notify("Logo demo needs an active UI header", "warning");
        return;
      }

      const requestedSeconds = trimmedArgs ? Number.parseInt(trimmedArgs, 10) : LOGO_DEMO_DEFAULT_SECONDS;
      const durationSeconds = Number.isFinite(requestedSeconds)
        ? Math.max(1, Math.min(LOGO_DEMO_MAX_SECONDS, requestedSeconds))
        : LOGO_DEMO_DEFAULT_SECONDS;

      stopLogoDemo();
      showRandomLogoAnimation();
      logoDemoInterval = setInterval(showRandomLogoAnimation, LOGO_DEMO_STEP_MS);
      logoDemoTimeout = setTimeout(() => {
        stopLogoDemo();
        ctx.ui.notify("Logo demo finished", "info");
      }, durationSeconds * 1000);
      ctx.ui.notify(`Logo demo started for ${durationSeconds}s`, "info");
    },
  });

  return stopLogoDemo;
}
