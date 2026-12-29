import { LocalStorage } from "@raycast/api";

// The key and format match the first version, so existing lists keep working.
const key = "bins";

export async function getBinNames(): Promise<string[]> {
  const stored = await LocalStorage.getItem<string>(key);
  return stored ? JSON.parse(stored) : [];
}

export async function rememberBin(name: string): Promise<void> {
  const names = await getBinNames();
  if (!names.includes(name)) await LocalStorage.setItem(key, JSON.stringify([name, ...names]));
}

export async function forgetBins(names: string[]): Promise<void> {
  const remaining = (await getBinNames()).filter((name) => !names.includes(name));
  await LocalStorage.setItem(key, JSON.stringify(remaining));
}
