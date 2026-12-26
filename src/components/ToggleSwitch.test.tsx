import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ToggleSwitch from "./ToggleSwitch";

describe("ToggleSwitch", () => {
  it("reflects unchecked state on the checkbox and label", () => {
    const { container } = render(
      <ToggleSwitch checked={false} onChange={vi.fn()} />,
    );
    const checkbox = screen.getByRole("checkbox");
    const label = container.querySelector("label");

    expect(checkbox).not.toBeChecked();
    expect(label).toHaveClass("toggle-switch");
    expect(label).not.toHaveClass("is-on");
  });

  it("reflects checked state on the checkbox and label", () => {
    const { container } = render(
      <ToggleSwitch checked={true} onChange={vi.fn()} />,
    );
    const checkbox = screen.getByRole("checkbox");
    const label = container.querySelector("label");

    expect(checkbox).toBeChecked();
    expect(label).toHaveClass("toggle-switch", "is-on");
  });

  it("calls onChange with the toggled boolean when clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <ToggleSwitch checked={false} onChange={onChange} />,
    );

    const checkbox = screen.getByRole("checkbox");
    await user.click(checkbox);
    expect(onChange).toHaveBeenLastCalledWith(true);

    // Rerender as controlled component to test toggling back to false.
    rerender(<ToggleSwitch checked={true} onChange={onChange} />);
    await user.click(checkbox);
    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("calls onChange with the toggled boolean when Space is pressed", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ToggleSwitch checked={false} onChange={onChange} />);

    const checkbox = screen.getByRole("checkbox");
    checkbox.focus();
    await user.keyboard(" ");

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("disables interactions and applies .is-disabled when disabled", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(
      <ToggleSwitch checked={false} onChange={onChange} disabled />,
    );

    const checkbox = screen.getByRole("checkbox");
    const label = container.querySelector("label");

    expect(checkbox).toBeDisabled();
    expect(label).toHaveClass("is-disabled");

    // Try clicking both the checkbox and the wrapping label.
    await user.click(checkbox);
    if (label) await user.click(label);

    // Focus cannot land on a disabled input in browsers, so dispatch Space directly.
    checkbox.focus();
    await user.keyboard(" ");

    expect(onChange).not.toHaveBeenCalled();
  });

  it("applies the title prop to the wrapping label", () => {
    const { container } = render(
      <ToggleSwitch checked={false} onChange={vi.fn()} title="Auto-save PNG" />,
    );
    const label = container.querySelector("label");

    expect(label).toHaveAttribute("title", "Auto-save PNG");
  });
});
