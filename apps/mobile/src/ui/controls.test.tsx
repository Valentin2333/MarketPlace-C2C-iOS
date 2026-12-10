import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { haptics } from "@/platform/haptics";
import { colors } from "@/theme";
import { Chip, FilterChip } from "./Chip";
import { ListRow, ListSection, ToggleRow } from "./List";
import { SearchField } from "./SearchField";
import { SegmentedControl } from "./SegmentedControl";
import { TextField } from "./TextField";
import { expectMinTarget } from "./testing";

jest.mock("@/platform/haptics", () => ({
  haptics: { selection: jest.fn(), impact: jest.fn(), notify: jest.fn() },
}));

function ControlledTitle() {
  const [value, setValue] = useState("");
  return (
    <TextField label="Title" value={value} onChangeText={setValue} clearable />
  );
}

beforeEach(() => jest.clearAllMocks());

describe("TextField", () => {
  it("labels the input and exposes the error as its hint", async () => {
    await render(
      <TextField label="Email" value="a@" error="Enter a valid email." />,
    );
    const input = screen.getByLabelText("Email");
    expect(input.props.accessibilityHint).toBe("Enter a valid email.");
    expect(screen.getByText("Enter a valid email.")).toHaveStyle({
      color: colors.light.danger,
    });
  });

  it("works as a controlled field and clears its value", async () => {
    await render(<ControlledTitle />);
    await fireEvent.changeText(screen.getByLabelText("Title"), "Bike");
    expect(screen.getByLabelText("Title").props.value).toBe("Bike");
    await fireEvent.press(screen.getByRole("button", { name: "Clear text" }));
    expect(screen.getByLabelText("Title").props.value).toBe("");
  });

  it("toggles secure entry with a labelled eye button", async () => {
    await render(<TextField label="Password" value="secret" secure />);
    expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(true);
    const eye = screen.getByRole("button", { name: "Show password" });
    expectMinTarget(eye);
    await fireEvent.press(eye);
    expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(false);
    expect(
      screen.getByRole("button", { name: "Hide password" }),
    ).toBeOnTheScreen();
  });
});

describe("SearchField", () => {
  it("submits the query and offers a clear button only with text", async () => {
    const onSubmit = jest.fn();
    const onChangeText = jest.fn();
    await render(
      <SearchField
        value="lamp"
        onChangeText={onChangeText}
        onSubmit={onSubmit}
        placeholder="Search listings"
      />,
    );
    const input = screen.getByLabelText("Search listings");
    await fireEvent(input, "submitEditing", { nativeEvent: { text: "lamp" } });
    expect(onSubmit).toHaveBeenCalledWith("lamp");
    await fireEvent.press(screen.getByRole("button", { name: "Clear search" }));
    expect(onChangeText).toHaveBeenCalledWith("");
  });
});

describe("SegmentedControl", () => {
  it("renders tabs, marks the selection and fires a selection haptic", async () => {
    const onChange = jest.fn();
    await render(
      <SegmentedControl
        accessibilityLabel="Report type"
        value="listings"
        onChange={onChange}
        segments={[
          { value: "listings", label: "Listings" },
          { value: "users", label: "Users" },
        ]}
      />,
    );
    expect(screen.getByRole("tab", { name: "Listings" })).toBeSelected();
    await fireEvent.press(screen.getByRole("tab", { name: "Users" }));
    expect(onChange).toHaveBeenCalledWith("users");
    expect(haptics.selection).toHaveBeenCalled();
    expectMinTarget(screen.getByRole("tab", { name: "Users" }), "height");
  });
});

describe("Chip and FilterChip", () => {
  it("offers a removable chip with a remove label", async () => {
    const onRemove = jest.fn();
    await render(<Chip label="Sofia" onRemove={onRemove} />);
    const chip = screen.getByRole("button", { name: "Remove Sofia" });
    expectMinTarget(chip, "height");
    await fireEvent.press(chip);
    expect(onRemove).toHaveBeenCalled();
  });

  it("toggles a filter chip and reports its selected state", async () => {
    const onToggle = jest.fn();
    await render(
      <FilterChip label="Electronics" selected={false} onToggle={onToggle} />,
    );
    const chip = screen.getByRole("button", { name: "Electronics" });
    expect(chip).not.toBeSelected();
    await fireEvent.press(chip);
    expect(onToggle).toHaveBeenCalledWith(true);
  });
});

describe("List rows", () => {
  it("renders an inset-grouped section with a header and tappable rows", async () => {
    const onPress = jest.fn();
    await render(
      <ListSection header="Account" footer="Signed in as Ana.">
        <ListRow title="Edit profile" onPress={onPress} />
        <ListRow title="Email" value="ana@example.com" />
      </ListSection>,
    );
    expect(screen.getByRole("header", { name: "Account" })).toBeOnTheScreen();
    const row = screen.getByRole("button", { name: "Edit profile" });
    expectMinTarget(row, "height");
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByLabelText("Email, ana@example.com")).toBeOnTheScreen();
    expect(screen.getByText("Signed in as Ana.")).toBeOnTheScreen();
  });

  it("exposes a toggle row as a switch with its checked state", async () => {
    const onValueChange = jest.fn();
    await render(
      <ToggleRow
        title="Dark mode"
        value={false}
        onValueChange={onValueChange}
      />,
    );
    const toggle = screen.getByRole("switch", { name: "Dark mode" });
    expect(toggle).not.toBeChecked();
    await fireEvent.press(toggle);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});
