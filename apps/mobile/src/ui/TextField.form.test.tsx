import { zodResolver } from "@hookform/resolvers/zod";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "./Button";
import { TextField } from "./TextField";

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

const schema = z.object({
  email: z.email("Enter a valid email."),
});

type Values = z.infer<typeof schema>;

function EmailForm({ onValid }: { onValid: (values: Values) => void }) {
  const { control, handleSubmit } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });
  return (
    <>
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            label="Email"
            name={field.name}
            ref={field.ref}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />
      <Button label="Continue" onPress={() => handleSubmit(onValid)()} />
    </>
  );
}

describe("TextField with react-hook-form", () => {
  it("shows the zod message, then submits the corrected value", async () => {
    const onValid = jest.fn();
    await render(<EmailForm onValid={onValid} />);
    const input = screen.getByLabelText("Email");

    await fireEvent.changeText(input, "ana@");
    await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Enter a valid email.")).toBeOnTheScreen();
    expect(onValid).not.toHaveBeenCalled();

    await fireEvent.changeText(input, "ana@example.com");
    await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    expect(screen.queryByText("Enter a valid email.")).toBeNull();
    expect(onValid.mock.calls[0]?.[0]).toEqual({ email: "ana@example.com" });
  });
});
