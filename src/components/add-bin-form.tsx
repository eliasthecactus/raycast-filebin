import { Action, ActionPanel, Form, Icon, useNavigation } from "@raycast/api";
import { useForm } from "@raycast/utils";
import { newBinName, parseBinName } from "../api";
import { rememberBin } from "../store";

export function AddBinForm({ onAdded }: { onAdded: () => void }) {
  const { pop } = useNavigation();
  const { handleSubmit, itemProps } = useForm<{ name: string }>({
    initialValues: { name: newBinName() },
    validation: {
      name: (value) => {
        try {
          parseBinName(value ?? "");
        } catch (error) {
          return (error as Error).message;
        }
      },
    },
    async onSubmit({ name }) {
      await rememberBin(parseBinName(name));
      onAdded();
      pop();
    },
  });

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Add Bin" icon={Icon.Plus} onSubmit={handleSubmit} />
        </ActionPanel>
      }
    >
      <Form.TextField {...itemProps.name} title="Name or Link" placeholder="https://filebin.net/…" />
      <Form.Description text="Paste a link to follow an existing bin, or keep the random name for a new one. Anyone who knows the name can open and delete the bin." />
    </Form>
  );
}
