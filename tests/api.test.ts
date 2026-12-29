import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, mock, test } from "node:test";
import {
  downloadFile,
  expiresIn,
  fileUrl,
  getBin,
  getBins,
  newBinName,
  parseBinName,
  uploadNames,
} from "../src/api.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const respond = (...responses: (() => Response)[]) =>
  mock.method(globalThis, "fetch", async () => (responses.length > 1 ? responses.shift()! : responses[0])());
const binAnswer = (created_at: string) => ({ bin: { created_at, readonly: false }, files: null });

afterEach(() => mock.restoreAll());

test("bin names are random and valid", () => {
  const names = new Set(Array.from({ length: 200 }, newBinName));
  assert.equal(names.size, 200);
  for (const name of names) assert.equal(parseBinName(name), name);
});

test("reads the bin name from text and links", () => {
  assert.equal(parseBinName("  my-bin_42 "), "my-bin_42");
  assert.equal(parseBinName("https://filebin.net/abcdefgh"), "abcdefgh");
  assert.equal(parseBinName("filebin.net/abcdefgh/photo.jpg?x=1"), "abcdefgh");
  assert.throws(() => parseBinName("short"), /at least 8/);
  assert.throws(() => parseBinName("https://example.com/abcdefgh"), /Use only/);
  assert.throws(() => parseBinName(""));
});

test("upload names never collide", () => {
  assert.deepEqual(uploadNames(["/a/x.txt"]), ["x.txt"]);
  assert.deepEqual(uploadNames(["/a/x.txt", "/b/X.txt", "/c/y"]), ["x.txt", "X_2.txt", "y"]);
  assert.deepEqual(uploadNames(["/a/x.txt"], "report"), ["report.txt"]);
  assert.deepEqual(uploadNames(["/a/x.txt", "/a/y.pdf"], "report"), ["report_1.txt", "report_2.pdf"]);
});

test("escapes file names in links", () => {
  assert.equal(fileUrl("abcdefgh", "a b#1?.txt"), "https://filebin.net/abcdefgh/a%20b%231%3F.txt");
});

test("tells new, active and deleted bins apart", async () => {
  respond(() => json(binAnswer("0001-01-01T00:00:00Z")));
  assert.equal((await getBin("abcdefgh")).state, "new");
  respond(() => json(binAnswer("2026-12-29T19:15:35Z")));
  assert.equal((await getBin("abcdefgh")).state, "active");
  respond(() => json(binAnswer("2026-12-29T19:15:35Z"), 404));
  assert.equal((await getBin("abcdefgh")).state, "gone");
});

test("one failing bin does not hide the others", async () => {
  mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("offline1")) throw new Error("no network");
    return json(binAnswer("2026-12-29T19:15:35Z"));
  });
  const bins = await getBins(["offline1", "abcdefgh"]);
  assert.deepEqual(
    bins.map((bin) => bin.state),
    ["unreachable", "active"],
  );
});

test("downloads never overwrite and never leave the folder", async () => {
  const directory = await mkdtemp(join(tmpdir(), "filebin-test-"));
  try {
    respond(() => new Response("content"));
    assert.equal(await downloadFile("abcdefgh", "a.txt", directory), join(directory, "a.txt"));
    assert.equal(await downloadFile("abcdefgh", "a.txt", directory), join(directory, "a (1).txt"));
    assert.equal(await downloadFile("abcdefgh", "../../evil.txt", directory), join(directory, ".._.._evil.txt"));
    assert.equal(await downloadFile("abcdefgh", "..", directory), join(directory, "download"));
    assert.equal(await readFile(join(directory, "a (1).txt"), "utf8"), "content");
  } finally {
    await rm(directory, { recursive: true });
  }
});

test("a failed download reports the reason and leaves nothing behind", async () => {
  const directory = await mkdtemp(join(tmpdir(), "filebin-test-"));
  try {
    respond(() => new Response("The file was not found", { status: 404 }));
    await assert.rejects(downloadFile("abcdefgh", "a.txt", directory), /The file was not found/);
    const broken = new ReadableStream({
      start: (controller) => controller.enqueue(new TextEncoder().encode("half")),
      pull: (controller) => controller.error(new Error("connection lost")),
    });
    respond(() => new Response(broken));
    await assert.rejects(downloadFile("abcdefgh", "a.txt", directory), /connection lost/);
    assert.deepEqual(await readdir(directory), []);
  } finally {
    await rm(directory, { recursive: true });
  }
});

test("shortens the expiry", () => {
  assert.equal(expiresIn({ expired_at_relative: "5 days from now" } as never), "in 5 days");
  assert.equal(expiresIn({ expired_at_relative: "now" } as never), "now");
});
