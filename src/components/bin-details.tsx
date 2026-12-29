import { Action, ActionPanel, Detail } from "@raycast/api";
import { type BinInfo, binUrl, expiresIn, qrCodeUrl } from "../api";

export function BinDetails({ name, info }: { name: string; info: BinInfo }) {
  const url = binUrl(name);
  const time = (value: string) => new Date(value).toLocaleString();
  return (
    <Detail
      navigationTitle={name}
      markdown={`![QR code with the link to this bin](${qrCodeUrl(name)})`}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Link title="Link" text={name} target={url} />
          <Detail.Metadata.Label title="Status" text={info.readonly ? "Locked" : "Open for uploads"} />
          <Detail.Metadata.Label title="Files" text={String(info.files)} />
          <Detail.Metadata.Label title="Size" text={info.bytes_readable} />
          <Detail.Metadata.Separator />
          <Detail.Metadata.Label title="Expires" text={`${time(info.expired_at)} (${expiresIn(info)})`} />
          <Detail.Metadata.Label title="Updated" text={time(info.updated_at)} />
          <Detail.Metadata.Label title="Created" text={time(info.created_at)} />
        </Detail.Metadata>
      }
      actions={
        <ActionPanel>
          <Action.CopyToClipboard title="Copy Link" content={url} />
          <Action.OpenInBrowser url={url} />
        </ActionPanel>
      }
    />
  );
}
