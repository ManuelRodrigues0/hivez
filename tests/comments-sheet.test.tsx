import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  user: { uid: "resident-1", displayName: "Rae Resident", photoURL: "" },
  profile: { username: "raeresident", displayName: "Rae Resident", photoURL: "" },
  listener: vi.fn(),
  loadOlder: vi.fn(),
  addComment: vi.fn(),
  toggleLike: vi.fn(),
  likeListener: vi.fn(),
  deleteComment: vi.fn(),
  reportComment: vi.fn(),
  getDoc: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  clipboard: vi.fn(),
}));

vi.mock("../src/context/AuthContext", () => ({
  useAuth: () => ({ user: mocks.user, profile: mocks.profile }),
}));
vi.mock("../src/firebase/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...parts: string[]) => parts.join("/"),
  getDoc: mocks.getDoc,
}));
vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }));
vi.mock("../src/hooks/useLiveProfile", () => ({
  useLiveProfile: (_uid: string, fallback: unknown) => fallback,
}));
vi.mock("../src/services/privacy", () => ({ searchUsers: vi.fn().mockResolvedValue([]) }));
vi.mock("../src/services/clipboard", () => ({ copyTextToClipboard: mocks.clipboard }));
vi.mock("../src/services/comments", () => ({
  addPostComment: mocks.addComment,
  getActiveMentionQuery: () => "",
  loadOlderPostComments: mocks.loadOlder,
  listenToLatestPostComments: mocks.listener,
  listenToCommentLikeState: mocks.likeListener,
  toggleCommentLike: mocks.toggleLike,
  deleteComment: mocks.deleteComment,
  reportComment: mocks.reportComment,
}));
vi.mock("../src/components/comments/OriginalPost", () => ({ default: () => <section>Original issue post</section> }));

import CommentsSheet from "../src/components/comments/CommentsSheet";

const createdAt = (seconds: number) => ({ seconds, toDate: () => new Date(seconds * 1000) });
const initialComments = [
  { id: "comment-1", uid: "resident-2", username: "samrivera", displayName: "Sam Rivera", photoURL: "", text: "The east entrance is blocked.", parentId: null, depth: 0, likes: 1, createdAt: createdAt(10) },
  { id: "reply-1", uid: "resident-3", username: "jamiechen", displayName: "Jamie Chen", photoURL: "", text: "I saw it too; I can add a photo.", parentId: "comment-1", depth: 1, likes: 0, createdAt: createdAt(20) },
  { id: "comment-2", uid: "resident-3", username: "jamiechen", displayName: "Jamie Chen", photoURL: "", text: "I will check the other side.", parentId: null, depth: 0, likes: 0, createdAt: createdAt(30) },
];

const post = {
  id: "issue-1",
  uid: "resident-2",
  username: "samrivera",
  displayName: "Sam Rivera",
  photoURL: "",
  caption: "A path is blocked near the park.",
  mediaUrl: "",
  mediaType: "text" as const,
  likes: 0,
  comments: 3,
  shares: 0,
  createdAt: createdAt(1),
  category: "roads",
};

function mount(onClose = vi.fn()) {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <CommentsSheet post={post} open onClose={onClose} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getDoc.mockResolvedValue({ data: () => mocks.profile });
  mocks.listener.mockImplementation((_postId, onNext) => {
    onNext({ comments: initialComments, cursor: { id: "cursor-1" }, hasMore: true });
    return vi.fn();
  });
  mocks.loadOlder.mockResolvedValue({
    comments: [{ id: "older-1", uid: "resident-2", username: "samrivera", displayName: "Sam Rivera", photoURL: "", text: "An earlier update.", parentId: null, depth: 0, likes: 0, createdAt: createdAt(0) }],
    cursor: null,
    hasMore: false,
  });
  mocks.addComment.mockResolvedValue("new-comment");
  mocks.likeListener.mockImplementation((_userId, _postId, _commentId, onNext, onCount) => {
    onNext(false);
    onCount?.(0);
    return vi.fn();
  });
  mocks.toggleLike.mockResolvedValue(undefined);
  mocks.reportComment.mockResolvedValue(undefined);
  mocks.deleteComment.mockResolvedValue(undefined);
  mocks.clipboard.mockResolvedValue(undefined);
});

describe("real comment sheet interactions", () => {
  it("shows comments, expands nested replies, and loads older comments on demand", async () => {
    mount();

    expect(await screen.findByRole("heading", { name: "Comments" })).toBeTruthy();
    expect(screen.getByText("3 comments")).toBeTruthy();
    expect(screen.queryByText("I saw it too; I can add a photo.")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "View 1 reply" }));
    expect(screen.getByText("I saw it too; I can add a photo.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Load earlier comments" }));
    expect(await screen.findByText("An earlier update.")).toBeTruthy();
    expect(mocks.loadOlder).toHaveBeenCalledWith("issue-1", { id: "cursor-1" });
  });

  it("posts a reply against the selected parent and returns the composer to comment mode", async () => {
    mount();
    await screen.findByText("The east entrance is blocked.");

    fireEvent.click(screen.getByRole("button", { name: "Reply to @samrivera" }));
    const composer = screen.getByRole("textbox", { name: "Write a reply" });
    fireEvent.change(composer, { target: { value: "I can help clear it." } });
    fireEvent.click(screen.getByRole("button", { name: "Send reply" }));

    await waitFor(() => expect(mocks.addComment).toHaveBeenCalledWith(expect.objectContaining({
      text: "I can help clear it.",
      parentId: "comment-1",
    })));
    expect(screen.getByRole("textbox", { name: "Add a comment" })).toBeTruthy();
  });

  it("submits a top-level comment without a parent", async () => {
    mount();
    await screen.findByText("The east entrance is blocked.");

    fireEvent.change(screen.getByRole("textbox", { name: "Add a comment" }), { target: { value: "I will bring extra bags." } });
    fireEvent.click(screen.getByRole("button", { name: "Send comment" }));

    await waitFor(() => expect(mocks.addComment).toHaveBeenCalledWith(expect.objectContaining({
      text: "I will bring extra bags.",
      parentId: null,
    })));
  });

  it("closes through the animated close path", async () => {
    const onClose = vi.fn();
    mount(onClose);
    await screen.findByRole("heading", { name: "Comments" });

    fireEvent.click(screen.getByRole("button", { name: "Close comments" }));
    expect(document.querySelector("dialog.hv-replies")?.classList.contains("is-closing")).toBe(true);
    await act(async () => { await new Promise(resolve => window.setTimeout(resolve, 170)); });
    expect(document.querySelector("dialog.hv-replies")?.hasAttribute("open")).toBe(false);
  });
});
