import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_DISPLAY_SETTINGS, type DisplaySettings } from "../types";
import SettingsPanel from "./SettingsPanel";

/** Build a fresh DisplaySettings fixture with optional overrides. */
function makeSettings(
  overrides: Partial<DisplaySettings> = {},
): DisplaySettings {
  return { ...DEFAULT_DISPLAY_SETTINGS, ...overrides };
}

/** Find the checkbox inside the ToggleSwitch label matching `title`. */
function getToggleByTitle(title: string): HTMLInputElement {
  const label = screen.getByTitle(title);
  const input = label.querySelector('input[type="checkbox"]');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`Expected checkbox inside toggle "${title}"`);
  }
  return input;
}

describe("SettingsPanel numeric inputs", () => {
  it("passes valid Trigger gain values through and falls back to 0 when empty", () => {
    const onSettingsChange = vi.fn();
    const settings = makeSettings();
    render(
      <SettingsPanel settings={settings} onSettingsChange={onSettingsChange} />,
    );

    const input = screen.getByLabelText("Trigger gain");
    fireEvent.change(input, { target: { value: "12.5" } });
    expect(onSettingsChange).toHaveBeenLastCalledWith({
      ...settings,
      amplitudeGain: 12.5,
    });

    // Empty input evaluates to "" -> Number("") === 0, matching the fallback.
    fireEvent.change(input, { target: { value: "" } });
    expect(onSettingsChange).toHaveBeenLastCalledWith({
      ...settings,
      amplitudeGain: 0,
    });
  });

  it("clamps negative Peak search width to 0 and accepts positive values", () => {
    const onSettingsChange = vi.fn();
    const settings = makeSettings();
    render(
      <SettingsPanel settings={settings} onSettingsChange={onSettingsChange} />,
    );

    const input = screen.getByLabelText("Peak search width");
    fireEvent.change(input, { target: { value: "-10" } });
    expect(onSettingsChange).toHaveBeenLastCalledWith({
      ...settings,
      peakWidthUs: 0,
    });

    fireEvent.change(input, { target: { value: "75" } });
    expect(onSettingsChange).toHaveBeenLastCalledWith({
      ...settings,
      peakWidthUs: 75,
    });
  });

  it("clamps negative non-negative feature inputs to 0 when enabled", () => {
    const onSettingsChange = vi.fn();
    const settings = makeSettings({
      velocityEnabled: true,
      ccEnabled: true,
      lpfEnabled: true,
    });
    render(
      <SettingsPanel settings={settings} onSettingsChange={onSettingsChange} />,
    );

    fireEvent.change(screen.getByLabelText(/Distance/), {
      target: { value: "-5" },
    });
    expect(onSettingsChange).toHaveBeenLastCalledWith({
      ...settings,
      distanceMm: 0,
    });

    fireEvent.change(screen.getByLabelText(/Before/), {
      target: { value: "-3" },
    });
    expect(onSettingsChange).toHaveBeenLastCalledWith({
      ...settings,
      ccBeforeUs: 0,
    });

    fireEvent.change(screen.getByLabelText(/After/), {
      target: { value: "-20" },
    });
    expect(onSettingsChange).toHaveBeenLastCalledWith({
      ...settings,
      ccAfterUs: 0,
    });

    fireEvent.change(screen.getByLabelText(/Cutoff/), {
      target: { value: "-100" },
    });
    expect(onSettingsChange).toHaveBeenLastCalledWith({
      ...settings,
      lpfCutoffKHz: 0,
    });
  });

  it("preserves negative Trigger threshold values for bipolar traces", () => {
    const onSettingsChange = vi.fn();
    const settings = makeSettings({ triggerAutoEnabled: true });
    render(
      <SettingsPanel settings={settings} onSettingsChange={onSettingsChange} />,
    );

    fireEvent.change(screen.getByLabelText(/Threshold/), {
      target: { value: "-0.25" },
    });
    expect(onSettingsChange).toHaveBeenLastCalledWith({
      ...settings,
      triggerThresholdV: -0.25,
    });
  });

  it("disables feature numeric inputs when their toggle is off", () => {
    const settings = makeSettings({
      trimEnabled: false,
      velocityEnabled: false,
      triggerAutoEnabled: false,
      ccEnabled: false,
      lpfEnabled: false,
    });
    render(<SettingsPanel settings={settings} onSettingsChange={vi.fn()} />);

    expect(screen.getByLabelText(/Start/)).toBeDisabled();
    expect(screen.getByLabelText(/End/)).toBeDisabled();
    expect(screen.getByLabelText(/Distance/)).toBeDisabled();
    expect(screen.getByLabelText(/Threshold/)).toBeDisabled();
    expect(screen.getByLabelText(/Before/)).toBeDisabled();
    expect(screen.getByLabelText(/After/)).toBeDisabled();
    expect(screen.getByLabelText(/Cutoff/)).toBeDisabled();
  });
});

describe("SettingsPanel feature toggles", () => {
  const toggleCases: Array<{
    key: keyof DisplaySettings;
    title: string;
    initial: boolean;
  }> = [
    {
      key: "offsetEnabled",
      title: "Subtract the pre-trigger baseline from every sample",
      initial: true,
    },
    {
      key: "overlayPrevEnabled",
      title:
        "Draw the last confirmed file's traces faded behind the current ones",
      initial: false,
    },
    {
      key: "trimEnabled",
      title: "Show only the range between trim start and end",
      initial: false,
    },
    {
      key: "velocityEnabled",
      title:
        "Compute Start-to-Start (STS) / Peak-to-Peak (PTP) wave velocities",
      initial: false,
    },
    {
      key: "triggerAutoEnabled",
      title:
        "Auto-pick Trigger Start point at the first threshold crossing and derive Peak point",
      initial: false,
    },
    {
      key: "ccEnabled",
      title:
        "Estimate Receiver Start point by cross-correlation with the last confirmed file, then derive Peak point",
      initial: false,
    },
    {
      key: "lpfEnabled",
      title:
        "Apply a zero-phase 4th-order Butterworth low-pass to the Receiver trace before picking",
      initial: false,
    },
  ];

  it.each(toggleCases)(
    "toggles $key without altering other settings",
    async ({ key, title, initial }) => {
      const user = userEvent.setup();
      const onSettingsChange = vi.fn();
      const settings = makeSettings({ [key]: initial });
      render(
        <SettingsPanel
          settings={settings}
          onSettingsChange={onSettingsChange}
        />,
      );

      await user.click(getToggleByTitle(title));
      expect(onSettingsChange).toHaveBeenCalledTimes(1);
      expect(onSettingsChange).toHaveBeenCalledWith({
        ...settings,
        [key]: !initial,
      });
    },
  );
});

describe("SettingsPanel active card styling", () => {
  it("applies .is-on to enabled cards and omits it when disabled", () => {
    const { rerender } = render(
      <SettingsPanel
        settings={makeSettings({ offsetEnabled: false, trimEnabled: true })}
        onSettingsChange={vi.fn()}
      />,
    );

    const offsetCard = screen
      .getByText(/Subtract initial voltage/)
      .closest(".settings-item-card");
    const trimCard = screen
      .getByRole("heading", { name: "Time trimming" })
      .closest(".settings-inline-card");

    expect(offsetCard).not.toHaveClass("is-on");
    expect(trimCard).toHaveClass("is-on");

    rerender(
      <SettingsPanel
        settings={makeSettings({ offsetEnabled: true, trimEnabled: false })}
        onSettingsChange={vi.fn()}
      />,
    );

    expect(offsetCard).toHaveClass("is-on");
    expect(trimCard).not.toHaveClass("is-on");
  });
});
