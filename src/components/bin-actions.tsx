import { Action, ActionPanel, Alert, Icon, Keyboard, confirmAlert } from "@raycast/api";
import { type ArchiveType, type Bin, binUrl, deleteBin, downloadArchive, lockBin } from "../api";
import { downloadWithToast, withToast } from "../feedback";
import { forgetBins } from "../store";
import { BinDetails } from "./bin-details";
import { BinFiles } from "./bin-files";
import { UploadForm } from "./upload-form";

export function BinActions({ bin, onChanged }: { bin: Bin; onChanged: () => void }) {
  const { name } = bin;
  const hasFiles = bin.state === "active" && bin.files.length > 0;
  const isLocked = bin.state === "active" && bin.info.readonly;

  async function lock() {
    const confirmed = await confirmAlert({
      title: `Lock ${name}?`,
      message: "Nobody can add or change files afterwards. A bin cannot be unlocked, but it can still be deleted.",
      primaryAction: { title: "Lock" },
    });
    if (!confirmed) return;
    await withToast("Locking bin", "Bin locked", () => lockBin(name));
    onChanged();
  }

  async function remove() {
    const confirmed = await confirmAlert({
      title: `Delete ${name}?`,
      message: "This deletes all of its files from Filebin for everyone. It cannot be undone.",
      primaryAction: { title: "Delete", style: Alert.ActionStyle.Destructive },
    });
    if (!confirmed) return;
    await withToast("Deleting bin", "Bin deleted", async () => {
      await deleteBin(name);
      await forgetBins([name]);
    });
    onChanged();
  }

  const download = (type: ArchiveType) => downloadWithToast((directory) => downloadArchive(name, type, directory));

  return (
    <>
      <ActionPanel.Section title={name}>
        {bin.state === "active" && (
          <Action.Push
            title="Show Files"
            icon={Icon.List}
            target={<BinFiles name={name} />}
            onPop={onChanged} // Files may have been added or deleted.
          />
        )}
        {!isLocked && (
          <Action.Push
            title="Upload Files Here"
            icon={Icon.Upload}
            shortcut={{ modifiers: ["cmd"], key: "u" }}
            target={<UploadForm binName={name} onUploaded={onChanged} />}
          />
        )}
        <Action.CopyToClipboard title="Copy Link" content={binUrl(name)} shortcut={Keyboard.Shortcut.Common.Copy} />
        <Action.OpenInBrowser url={binUrl(name)} shortcut={Keyboard.Shortcut.Common.Open} />
        {bin.state === "active" && (
          <Action.Push
            title="Show QR Code and Details"
            icon={Icon.BarCode}
            shortcut={{ modifiers: ["cmd"], key: "i" }}
            target={<BinDetails name={name} info={bin.info} />}
          />
        )}
      </ActionPanel.Section>
      {hasFiles && (
        <ActionPanel.Section>
          <Action
            title="Download as Zip"
            icon={Icon.Download}
            shortcut={{ modifiers: ["cmd"], key: "d" }}
            onAction={() => download("zip")}
          />
          <Action title="Download as Tar" icon={Icon.Download} onAction={() => download("tar")} />
        </ActionPanel.Section>
      )}
      <ActionPanel.Section>
        {bin.state === "active" && !isLocked && <Action title="Lock Bin" icon={Icon.Lock} onAction={lock} />}
        <Action
          title="Remove from List"
          icon={Icon.MinusCircle}
          shortcut={Keyboard.Shortcut.Common.Remove}
          onAction={() => forgetBins([name]).then(onChanged)}
        />
        {bin.state === "active" && (
          <Action
            title="Delete Bin"
            icon={Icon.Trash}
            style={Action.Style.Destructive}
            shortcut={Keyboard.Shortcut.Common.RemoveAll}
            onAction={remove}
          />
        )}
      </ActionPanel.Section>
    </>
  );
}
