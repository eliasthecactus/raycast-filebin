// Talks to the real filebin.net with small dummy files, and deletes the bins it creates.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import * as api from "../src/api.ts";

async function withBin(name: string, task: (directory: string) => Promise<void>) {
  const directory = await mkdtemp(join(tmpdir(), "filebin-live-"));
  try {
    await task(directory);
  } finally {
    await api.deleteBin(name).catch(() => {});
    await rm(directory, { recursive: true });
  }
}

test("uploads, downloads, deletes and locks", { timeout: 120_000 }, async () => {
  const bin = api.newBinName();
  await withBin(bin, async (directory) => {
    assert.equal((await api.getBin(bin)).state, "new");

    const content = randomBytes(200_000);
    const source = join(directory, "source.bin");
    await writeFile(source, content);
    const first = await api.uploadFile(bin, source, "Zürich plan #1.bin");
    const second = await api.uploadFile(bin, source, "second.bin");
    assert.equal(first.bytes, content.length);

    const path = await api.downloadFile(bin, first.filename, directory);
    assert.ok(content.equals(await readFile(path)));
    const zip = await api.downloadArchive(bin, "zip", directory);
    assert.equal((await readFile(zip)).subarray(0, 2).toString(), "PK");

    await api.deleteFile(bin, second.filename);
    await api.lockBin(bin);
    const state = await api.getBin(bin);
    assert.ok(state.state === "active" && state.info.readonly);
    assert.deepEqual(
      state.files.map((file) => file.filename),
      [first.filename],
    );
    await assert.rejects(api.uploadFile(bin, source, "late.bin"), /locked/);

    await api.deleteBin(bin);
    assert.equal((await api.getBin(bin)).state, "gone");
  });
});

test("accepts names with - and _", { timeout: 120_000 }, async () => {
  const bin = `${api.newBinName()}-a_b`;
  await withBin(bin, async (directory) => {
    const source = join(directory, "note.txt");
    await writeFile(source, "hello");
    assert.equal((await api.uploadFile(bin, source, "note.txt")).filename, "note.txt");
  });
});
