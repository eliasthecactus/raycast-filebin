import { Action, ActionPanel, Color, Icon, Keyboard, List } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { type Bin, expiresIn, getBins } from "./api";
import { AddBinForm } from "./components/add-bin-form";
import { BinActions } from "./components/bin-actions";
import { UploadForm } from "./components/upload-form";
import { forgetBins, getBinNames } from "./store";

const loadBins = async () => getBins(await getBinNames());

export default function FilebinManager() {
  const { data: bins = [], isLoading, revalidate } = useCachedPromise(loadBins);
  const gone = bins.filter((bin) => bin.state === "gone");

  const generalActions = (
    <ActionPanel.Section>
      <Action.Push
        title="Upload to New Bin"
        icon={Icon.Upload}
        shortcut={Keyboard.Shortcut.Common.New}
        target={<UploadForm onUploaded={revalidate} />}
      />
      <Action.Push
        title="Add Bin by Name or Link"
        icon={Icon.Plus}
        shortcut={{ modifiers: ["cmd", "shift"], key: "n" }}
        target={<AddBinForm onAdded={revalidate} />}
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
    <List isLoading={isLoading} searchBarPlaceholder="Search bins and files">
      <List.EmptyView
        icon={Icon.Tray}
        title="No bins yet"
        description="Press Enter to upload files and get a link"
        actions={<ActionPanel>{generalActions}</ActionPanel>}
      />
      <List.Section title="Bins">
        {bins
          .filter((bin) => bin.state !== "gone")
          .map((bin) => (
            <List.Item
              key={bin.name}
              {...describe(bin)}
              title={bin.name}
              keywords={bin.state === "active" ? bin.files.map((file) => file.filename) : []}
              actions={
                <ActionPanel>
                  <BinActions bin={bin} onChanged={revalidate} />
                  {generalActions}
                </ActionPanel>
              }
            />
          ))}
      </List.Section>
      <List.Section title="Expired or Deleted">
        {gone.map((bin) => (
          <List.Item
            key={bin.name}
            icon={{ source: Icon.XMarkCircle, tintColor: Color.SecondaryText }}
            title={bin.name}
            actions={
              <ActionPanel>
                <Action
                  title="Remove from List"
                  icon={Icon.MinusCircle}
                  onAction={() => forgetBins([bin.name]).then(revalidate)}
                />
                <Action
                  title="Remove All Expired Bins"
                  icon={Icon.Trash}
                  onAction={() => forgetBins(gone.map((other) => other.name)).then(revalidate)}
                />
                {generalActions}
              </ActionPanel>
            }
          />
        ))}
      </List.Section>
    </List>
  );
}

function describe(bin: Bin): Pick<List.Item.Props, "icon" | "subtitle" | "accessories"> {
  switch (bin.state) {
    case "active": {
      const { info, files } = bin;
      const count = `${files.length} ${files.length === 1 ? "file" : "files"}`;
      return {
        icon: { source: Icon.Tray, tintColor: Color.Blue },
        subtitle: files.length > 0 ? `${count}, ${info.bytes_readable}` : "Empty",
        accessories: [
          ...(info.readonly ? [{ tag: { value: "Locked", color: Color.Orange }, icon: Icon.Lock }] : []),
          {
            icon: Icon.Clock,
            text: `Expires ${expiresIn(info)}`,
            tooltip: new Date(info.expired_at).toLocaleString(),
          },
        ],
      };
    }
    case "unreachable":
      return {
        icon: { source: Icon.ExclamationMark, tintColor: Color.Red },
        subtitle: "Could not load",
        accessories: [{ icon: Icon.Info, tooltip: bin.message }],
      };
    default:
      return { icon: { source: Icon.Tray, tintColor: Color.SecondaryText }, subtitle: "Created on first upload" };
  }
}
