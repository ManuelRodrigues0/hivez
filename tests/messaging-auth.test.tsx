import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authDestination } from "../src/services/authDestination";
import { BeeMascot } from "../src/components/hivez/BeeMascot";

vi.mock("@/context/ThemeContext", () => ({ useTheme: () => ({ reducedMotion: false }) }));

describe("post-login destinations", () => {
  it.each([undefined, null, "https://elsewhere.test", "//elsewhere.test", "/\\elsewhere.test", "/login", "/login?next=/chats", "/signup/", "/complete-profile", { pathname: "/login" }])("resolves unsafe or auth-only destination %j to home", value => {
    expect(authDestination(value)).toBe("/");
  });
  it.each(["/", "/chats", "/post/abc?from=share#comments", "/settings/privacy"])("keeps the app destination %s", value => {
    expect(authDestination(value)).toBe(value);
  });
  it("resumes React Router location objects", () => {
    expect(authDestination({ pathname: "/chats", search: "?person=sam", hash: "#latest" })).toBe("/chats?person=sam#latest");
  });
});

describe("original bee animations", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it("plays the original greeting and holds its original privacy pose", () => {
    const onEnd = vi.fn();
    const view = render(<BeeMascot mood="idle" onAnimationEnd={onEnd} />);
    const art = screen.getByRole("img", { name: "Hivez bee mascot" });
    const root = view.container.firstElementChild!;
    const box = root.getAttribute("style");
    fireEvent.click(screen.getByRole("button", { name: "Say hi to the Hivez bee" }));
    expect(root.getAttribute("data-bee-clip")).toBe("wave");
    const greeting = view.container.querySelector("video")!;
    expect(greeting.getAttribute("src")).toContain("bee-wave.webm");
    fireEvent.loadedData(greeting);
    expect(greeting.style.opacity).toBe("1");
    fireEvent.ended(greeting);
    expect(onEnd).toHaveBeenCalledOnce();
    expect(root.getAttribute("data-bee-clip")).toBe("still");
    view.rerender(<BeeMascot mood="shy" onAnimationEnd={onEnd} />);
    expect(root.getAttribute("data-bee-clip")).toBe("shy");
    const privacy = view.container.querySelector("video")!;
    expect(privacy.getAttribute("src")).toContain("bee-shy.webm");
    privacy.currentTime = 1.65;
    fireEvent.timeUpdate(privacy);
    expect(privacy.currentTime).toBe(1.7);
    expect(privacy.dataset.privacyHeld).toBe("true");
    view.rerender(<BeeMascot mood="idle" onAnimationEnd={onEnd} />);
    expect(screen.getByRole("img", { name: "Hivez bee mascot" })).toBe(art);
    expect(root.getAttribute("style")).toBe(box);
    expect(view.container.querySelector("video")).toBeNull();
  });
  it("uses the original still image when reduced motion is requested", () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    const view = render(<BeeMascot mood="wave" />);
    expect(view.container.firstElementChild!.getAttribute("data-bee-clip")).toBe("still");
    expect(view.container.querySelector("video")).toBeNull();
    expect(screen.getByRole("img", { name: "Hivez bee mascot" }).getAttribute("src")).toContain("newbee2.png");
  });
});
