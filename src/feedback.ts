import { Toast, showInFinder, showToast } from "@raycast/api";
import { showFailureToast } from "@raycast/utils";
import { homedir } from "node:os";
import { basename, join } from "node:path";

/** Shows progress, then success or the reason it failed. */
export async function withToast(running: string, done: string, task: () => Promise<void>): Promise<void> {
  const toast = await showToast({ style: Toast.Style.Animated, title: running });
  try {
    await task();
    toast.style = Toast.Style.Success;
    toast.title = done;
  } catch (error) {
    await showFailureToast(error, { title: `${running} failed` });
  }
}

export async function downloadWithToast(task: (directory: string) => Promise<string>): Promise<void> {
  const toast = await showToast({ style: Toast.Style.Animated, title: "Downloading" });
  try {
    const path = await task(join(homedir(), "Downloads"));
    toast.style = Toast.Style.Success;
    toast.title = "Saved to Downloads";
    toast.message = basename(path);
    toast.primaryAction = { title: "Show in Finder", onAction: () => showInFinder(path) };
  } catch (error) {
    await showFailureToast(error, { title: "Download failed" });
  }
}
