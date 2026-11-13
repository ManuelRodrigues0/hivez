import { describe, expect, it } from "vitest";
import {
  jsonValue,
  parseBackup,
  sealBackup,
  type BackupContent,
} from "../src/services/backupFormat";

const owner = "backup-owner";
function fixture(): BackupContent {
  return {
    profile: {
      displayName: "A neighbour",
      bio: "Hello",
      privacy: { account: "private" },
    },
    posts: [
      {
        id: "post-1",
        data: {
          uid: owner,
          caption: "A community update",
          createdAt: {
            __hivezType: "timestamp",
            seconds: 1700000000,
            nanoseconds: 123456789,
          },
        },
      },
    ],
    comments: [],
    savedPosts: [],
    reHives: [],
    conversations: [],
    follows: { followers: [], following: [] },
    device: {
      "hivez-theme": "dark",
      "hivez-appearance-theme": "minecraft",
      "hivez-theme-effects": JSON.stringify({ taps: false, loaders: true }),
    },
  };
}
describe("Portable account backups", () => {
  it("round-trips a versioned backup with exact timestamp components and preferences", async () => {
    const backup = await sealBackup(fixture(), owner);
    const restored = await parseBackup(JSON.stringify(backup), owner);
    expect(restored.content).toEqual(fixture());
  });
  it("serializes Firebase-style timestamps and leaves media URLs readable", () => {
    expect(
      jsonValue({
        time: {
          seconds: 1700000000,
          nanoseconds: 987654321,
          toDate: () => new Date(),
        },
        mediaUrl: "https://example.com/image.jpg",
      }),
    ).toEqual({
      time: {
        __hivezType: "timestamp",
        seconds: 1700000000,
        nanoseconds: 987654321,
      },
      mediaUrl: "https://example.com/image.jpg",
    });
  });
  it("detects a file edited after export", async () => {
    const backup = await sealBackup(fixture(), owner);
    backup.content.posts[0].data.caption = "Changed";
    await expect(parseBackup(JSON.stringify(backup), owner)).rejects.toThrow(
      /changed or is damaged/,
    );
  });
  it("accepts JSON formatting and key-order changes without losing integrity", async () => {
    const backup = await sealBackup(fixture(), owner);
    const reordered = {
      integrity: backup.integrity,
      content: backup.content,
      version: backup.version,
      ownerUid: backup.ownerUid,
      exportedAt: backup.exportedAt,
      format: backup.format,
      notes: backup.notes,
    };
    await expect(
      parseBackup(JSON.stringify(reordered, null, 4), owner),
    ).resolves.toEqual(backup);
  });
  it("rejects another account's backup", async () => {
    await expect(
      parseBackup(
        JSON.stringify(await sealBackup(fixture(), owner)),
        "someone-else",
      ),
    ).rejects.toThrow(/another account/);
  });
  it("rejects records that do not belong to the owner even if the file has a valid checksum", async () => {
    const content = fixture();
    content.posts[0].data.uid = "someone-else";
    await expect(
      parseBackup(JSON.stringify(await sealBackup(content, owner)), owner),
    ).rejects.toThrow(/do not belong/);
  });
  it("rejects duplicate IDs before any restore", async () => {
    const content = fixture();
    content.posts.push(content.posts[0]);
    await expect(
      parseBackup(JSON.stringify(await sealBackup(content, owner)), owner),
    ).rejects.toThrow(/duplicate record/);
  });
  it("rejects unsupported and obsolete exports with an actionable message", async () => {
    await expect(
      parseBackup(
        JSON.stringify({
          exportedAt: new Date().toISOString(),
          profile: {},
          posts: [],
        }),
        owner,
      ),
    ).rejects.toThrow(/Older data exports/);
  });
  it("rejects malformed JSON", async () => {
    await expect(parseBackup("{", owner)).rejects.toThrow(/not valid JSON/);
  });
  it("rejects prototype keys before parsing or restoring", async () => {
    await expect(
      parseBackup('{"__proto__":{"admin":true}}', owner),
    ).rejects.toThrow(/invalid field/);
  });
  it("excludes foreign-account device keys and sign-in state", async () => {
    const content = fixture();
    content.device["firebase:authUser:secret"] = "credentials";
    await expect(
      parseBackup(JSON.stringify(await sealBackup(content, owner)), owner),
    ).rejects.toThrow(/unsupported device/);
  });
  it("rejects corrupt local chat data rather than overwriting existing conversations", async () => {
    const content = fixture();
    content.device[`hivez-local-chats:${owner}`] = "{bad";
    await expect(
      parseBackup(JSON.stringify(await sealBackup(content, owner)), owner),
    ).rejects.toThrow(/damaged device/);
  });
});
