import {
  Action,
  ActionPanel,
  Clipboard,
  Form,
  Icon,
  Toast,
  getSelectedFinderItems,
  showHUD,
  showToast,
  useNavigation,
} from "@raycast/api";
import { useForm, usePromise } from "@raycast/utils";
import { stat } from "node:fs/promises";
import { useState } from "react";
import { binUrl, getBins, newBinName, uploadFile, uploadNames } from "../api";
import { getBinNames, rememberBin } from "../store";

type Values = { files: string[]; bin: string; baseName: string };
type Props = { binName?: string; onUploaded?: () => void };

export function UploadForm({ binName, onUploaded }: Props) {
  const { pop } = useNavigation();
  // Fixed for the lifetime of the form, so a retry goes to the same bin.
  const [newName] = useState(newBinName);

  const { handleSubmit, itemProps, setValue, values } = useForm<Values>({
    initialValues: { files: [], bin: binName ?? newName, baseName: "" },
    validation: {
      files: (paths) => (paths?.length ? undefined : "Choose at least one file"),
      baseName: (text) => (text?.includes("/") ? "Cannot contain /" : undefined),
    },
    onSubmit: upload,
  });

  usePromise(selectedFiles, [], {
    onData: (paths) => {
      if (paths.length > 0 && values.files.length === 0) setValue("files", paths);
    },
  });

  const { data: bins = [] } = usePromise(async () => (binName ? [] : getBins(await getBinNames())));
  const writable = bins.filter((bin) => bin.state === "new" || (bin.state === "active" && !bin.info.readonly));

  async function upload({ files, bin, baseName }: Values) {
    const names = uploadNames(files, baseName.trim());
    const failures: string[] = [];
    const toast = await showToast({ style: Toast.Style.Animated, title: "Uploading" });

    for (const [index, path] of files.entries()) {
      toast.title = files.length > 1 ? `Uploading ${index + 1} of ${files.length}` : "Uploading";
      toast.message = names[index];
      try {
        await uploadFile(bin, path, names[index]);
        await rememberBin(bin);
      } catch (error) {
        failures.push(`${names[index]}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    if (failures.length < files.length) onUploaded?.();
    if (failures.length > 0) {
      toast.style = Toast.Style.Failure;
      toast.title = files.length > 1 ? `${failures.length} of ${files.length} uploads failed` : "Upload failed";
      toast.message = failures.join("\n");
      return; // The form stays open, and submitting it again replaces what did arrive.
    }

    await Clipboard.copy(binUrl(bin));
    const summary = files.length > 1 ? `Uploaded ${files.length} files` : `Uploaded ${names[0]}`;
    if (onUploaded) {
      toast.style = Toast.Style.Success;
      toast.title = summary;
      toast.message = "Link copied";
      pop();
    } else {
      await showHUD(`${summary}, link copied`);
    }
  }

  return (
    <Form
      navigationTitle={binName ? `Upload to ${binName}` : undefined}
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Upload and Copy Link" icon={Icon.Upload} onSubmit={handleSubmit} />
        </ActionPanel>
      }
    >
      <Form.FilePicker {...itemProps.files} title="Files" />
      {!binName && (
        <Form.Dropdown {...itemProps.bin} title="Bin">
          <Form.Dropdown.Item value={newName} title="New bin" icon={Icon.Plus} />
          {writable.map((bin) => (
            <Form.Dropdown.Item key={bin.name} value={bin.name} title={bin.name} icon={Icon.Tray} />
          ))}
        </Form.Dropdown>
      )}
      <Form.TextField
        {...itemProps.baseName}
        title="Rename To"
        placeholder="Optional"
        info="Replaces the file name and keeps the extension. Several files are numbered: name_1, name_2."
      />
      <Form.Description text="Anyone with the link can download and delete the files. Filebin removes them after about 6 days." />
    </Form>
  );
}

/** Raycast throws when Finder is not the frontmost app. Then the form just starts empty. */
async function selectedFiles(): Promise<string[]> {
  const items = await getSelectedFinderItems().catch(() => []);
  const checked = await Promise.all(items.map(async ({ path }) => ((await stat(path)).isFile() ? path : undefined)));
  return checked.filter((path) => path !== undefined);
}
