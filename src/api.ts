// Client for https://filebin.net/api. It has no Raycast imports, so the tests can run it in plain Node.
import { randomInt } from "node:crypto";
import { createReadStream } from "node:fs";
import { type FileHandle, mkdir, open, rm, stat } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";

const baseUrl = "https://filebin.net";

export type RemoteFile = {
  filename: string;
  "content-type": string;
  bytes: number;
  bytes_readable: string;
  updated_at: string;
};

export type BinInfo = {
  readonly: boolean;
  bytes_readable: string;
  files: number;
  created_at: string;
  updated_at: string;
  expired_at: string;
  expired_at_relative: string;
};

export type Bin = { name: string } & (
  | { state: "active"; info: BinInfo; files: RemoteFile[] }
  | { state: "new" } // Filebin creates a bin on its first upload.
  | { state: "gone" }
  | { state: "unreachable"; message: string }
);

export type ArchiveType = "zip" | "tar";

export const binUrl = (bin: string) => `${baseUrl}/${encodeURIComponent(bin)}`;
export const fileUrl = (bin: string, filename: string) => `${binUrl(bin)}/${encodeURIComponent(filename)}`;
export const qrCodeUrl = (bin: string) => `${baseUrl}/qr/${encodeURIComponent(bin)}`;

/** Anyone who knows the name can read and delete the bin, so it has to be unguessable. */
export function newBinName(): string {
  const characters = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length: 16 }, () => characters[randomInt(characters.length)]).join("");
}

/** Accepts a bin name or any link to a bin or one of its files. */
export function parseBinName(text: string): string {
  const trimmed = text.trim();
  const name = /^(?:https?:\/\/)?(?:www\.)?filebin\.net\/([^/?#]+)/i.exec(trimmed)?.[1] ?? trimmed;
  if (!/^[A-Za-z0-9_-]+$/.test(name)) throw new Error("Use only letters, digits, - and _");
  if (name.length < 8) throw new Error("Use at least 8 characters");
  return name;
}

/** Picks one distinct remote name per file: files from different folders can share a name. */
export function uploadNames(paths: string[], baseName?: string): string[] {
  const taken = new Set<string>();
  return paths.map((path, index) => {
    const extension = extname(path);
    const suffix = paths.length > 1 ? `_${index + 1}` : "";
    const stem = baseName ? `${baseName}${suffix}` : basename(path, extension);
    let name = `${stem}${extension}`;
    for (let copy = 2; taken.has(name.toLowerCase()); copy++) name = `${stem}_${copy}${extension}`;
    taken.add(name.toLowerCase());
    return name;
  });
}

async function check(response: Response): Promise<Response> {
  if (response.ok) return response;
  const detail = (await response.text()).trim();
  const readable = detail && detail.length < 200 && !detail.startsWith("<");
  throw new Error(readable ? detail : `Filebin answered with status ${response.status}`);
}

export async function getBin(name: string): Promise<Bin> {
  const response = await fetch(binUrl(name), {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 404) return { name, state: "gone" };
  const { bin, files } = (await (await check(response)).json()) as { bin: BinInfo; files: RemoteFile[] | null };
  // An unused name is answered with a placeholder dated to the year 1.
  if (bin.created_at.startsWith("0001-")) return { name, state: "new" };
  return { name, state: "active", info: bin, files: files ?? [] };
}

/** One bin that fails to load must not hide the others. */
export function getBins(names: string[]): Promise<Bin[]> {
  return Promise.all(
    names.map((name) =>
      getBin(name).catch((error): Bin => ({ name, state: "unreachable", message: String(error?.message ?? error) })),
    ),
  );
}

export async function lockBin(name: string): Promise<void> {
  await check(await fetch(binUrl(name), { method: "PUT" }));
}

export async function deleteBin(name: string): Promise<void> {
  await check(await fetch(binUrl(name), { method: "DELETE" }));
}

export async function deleteFile(bin: string, filename: string): Promise<void> {
  await check(await fetch(fileUrl(bin, filename), { method: "DELETE" }));
}

/** Streams the file, so large ones are not read into memory. */
export async function uploadFile(bin: string, path: string, filename: string): Promise<RemoteFile> {
  const { size } = await stat(path);
  const response = await fetch(fileUrl(bin, filename), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Length": String(size) },
    body: Readable.toWeb(createReadStream(path)),
    duplex: "half",
  } as RequestInit);
  // Filebin replaces some characters, so the stored name can differ from the requested one.
  return ((await (await check(response)).json()) as { file: RemoteFile }).file;
}

/**
 * The first download request is answered with a notice page and a cookie. The API documentation says
 * to repeat the request with that cookie. Files then redirect to storage, archives stream directly.
 */
async function openDownload(url: string): Promise<Response> {
  let response = await fetch(url, { redirect: "manual" });
  const cookie = response.headers.getSetCookie().map((value) => value.split(";")[0]);
  if (response.status === 200 && cookie.length > 0) {
    await response.body?.cancel();
    response = await fetch(url, { redirect: "manual", headers: { Cookie: cookie.join("; ") } });
  }
  const location = response.headers.get("location");
  if (location) return check(await fetch(new URL(location, url)));
  await check(response);
  if (response.headers.get("content-type")?.startsWith("text/html")) {
    throw new Error("Filebin showed a web page instead of the file, open it in the browser");
  }
  return response;
}

/** Creates "name (1).ext" and so on rather than overwriting a file. */
async function createUnique(directory: string, filename: string): Promise<{ path: string; handle: FileHandle }> {
  const safe = basename(filename.replaceAll(/[/\\:]/g, "_"));
  const name = /^\.*$/.test(safe) ? "download" : safe;
  const extension = extname(name);
  for (let copy = 0; ; copy++) {
    const path = join(directory, copy ? `${basename(name, extension)} (${copy})${extension}` : name);
    try {
      return { path, handle: await open(path, "wx") };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
}

async function download(url: string, directory: string, filename: string): Promise<string> {
  const response = await openDownload(url);
  if (!response.body) throw new Error("Filebin sent no content");
  await mkdir(directory, { recursive: true });
  const { path, handle } = await createUnique(directory, filename);
  try {
    await pipeline(Readable.fromWeb(response.body as ReadableStream), handle.createWriteStream());
  } catch (error) {
    await rm(path, { force: true }); // Do not leave half a file behind.
    throw error;
  }
  return path;
}

export const downloadFile = (bin: string, filename: string, directory: string) =>
  download(fileUrl(bin, filename), directory, filename);

export const downloadArchive = (bin: string, type: ArchiveType, directory: string) =>
  download(`${baseUrl}/archive/${encodeURIComponent(bin)}/${type}`, directory, `${bin}.${type}`);

/** "5 days from now" reads better as "in 5 days" next to a label. */
export const expiresIn = (info: BinInfo) => info.expired_at_relative.replace(/^(.+) from now$/, "in $1");
