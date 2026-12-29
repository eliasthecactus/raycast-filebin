import { Action, ActionPanel, Alert, Icon, Keyboard, List, confirmAlert } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { type RemoteFile, binUrl, deleteFile, downloadFile, fileUrl, getBin } from "../api";
import { downloadWithToast, withToast } from "../feedback";
import { UploadForm } from "./upload-form";

export function BinFiles({ name }: { name: string }) {
  const { data: bin, isLoading, error, revalidate } = usePromise(getBin, [name]);
  const files = bin?.state === "active" ? bin.files : [];
  const isLocked = bin?.state === "active" && bin.info.readonly;

  async function remove(file: RemoteFile) {
    const confirmed = await confirmAlert({
      title: `Delete ${file.filename}?`,
      message: "This deletes the file from Filebin for everyone. It cannot be undone.",
      primaryAction: { title: "Delete", style: Alert.ActionStyle.Destructive },
    });
    if (!confirmed) return;
    await withToast("Deleting file", "File deleted", () => deleteFile(name, file.filename));
    revalidate();
  }

  const binActions = (
    <ActionPanel.Section title={name}>
      {!isLocked && (
        <Action.Push
          title="Upload Files Here"
          icon={Icon.Upload}
          shortcut={{ modifiers: ["cmd"], key: "u" }}
          target={<UploadForm binName={name} onUploaded={revalidate} />}
        />
      )}
      <Action.CopyToClipboard
        title="Copy Link to Bin"
        content={binUrl(name)}
        shortcut={{ modifiers: ["cmd"], key: "l" }}
      />
      <Action
        title="Refresh"
        icon={Icon.ArrowClockwise}
        shortcut={Keyboard.Shortcut.Common.Refresh}
        onAction={revalidate}
      />
    </ActionPanel.Section>
  );

  return (
    <List
      isLoading={isLoading}
      navigationTitle={isLocked ? `${name} (locked)` : name}
      searchBarPlaceholder="Search files"
    >
      <List.EmptyView
        icon={error ? Icon.ExclamationMark : Icon.Tray}
        title={error ? "Could not load the bin" : bin?.state === "gone" ? "This bin has expired" : "No files"}
        description={error?.message}
        actions={<ActionPanel>{binActions}</ActionPanel>}
      />
      {files.map((file) => (
        <List.Item
          key={file.filename}
          icon={iconFor(file)}
          title={file.filename}
          accessories={[
            { text: file.bytes_readable },
            { date: new Date(file.updated_at), tooltip: `Uploaded ${new Date(file.updated_at).toLocaleString()}` },
          ]}
          actions={
            <ActionPanel>
              <ActionPanel.Section title={file.filename}>
                <Action
                  title="Download"
                  icon={Icon.Download}
                  onAction={() => downloadWithToast((directory) => downloadFile(name, file.filename, directory))}
                />
                <Action.CopyToClipboard
                  title="Copy Link"
                  content={fileUrl(name, file.filename)}
                  shortcut={Keyboard.Shortcut.Common.Copy}
                />
                <Action.OpenInBrowser url={fileUrl(name, file.filename)} shortcut={Keyboard.Shortcut.Common.Open} />
                <Action.CopyToClipboard title="Copy File Name" content={file.filename} />
                <Action
                  title="Delete File"
                  icon={Icon.Trash}
                  style={Action.Style.Destructive}
                  shortcut={Keyboard.Shortcut.Common.Remove}
                  onAction={() => remove(file)}
                />
              </ActionPanel.Section>
              {binActions}
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}

function iconFor(file: RemoteFile): Icon {
  const type = file["content-type"];
  if (type.startsWith("image/")) return Icon.Image;
  if (type.startsWith("video/")) return Icon.FilmStrip;
  if (type.startsWith("audio/")) return Icon.Music;
  if (type.startsWith("text/")) return Icon.Text;
  if (/zip|tar|compressed|rar/.test(type)) return Icon.Box;
  return Icon.Document;
}
