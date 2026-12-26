import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import InputFolderDialog from "./InputFolderDialog";

/** Build an inline synthetic File for dialog tests without disk fixtures. */
function makeFile(name: string): File {
  return new File(["t,v\n0,0\n"], name, { type: "text/csv" });
}

describe("InputFolderDialog", () => {
  it("shows empty-folder state and disables Load when no files are provided", () => {
    const onLoad = vi.fn();
    const onCancel = vi.fn();

    render(
      <InputFolderDialog
        folderName="empty-dir"
        allFiles={[]}
        onLoad={onLoad}
        onCancel={onCancel}
      />,
    );

    expect(
      screen.getByText(
        "No .csv / .tsv / .txt files were found in this folder.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("0 of 0 files match")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Load 0 files" })).toBeDisabled();
  });

  it("filters live with case-insensitive AND matching by default", async () => {
    const user = userEvent.setup();
    const files = [
      makeFile("sample_15kHz_run1.csv"),
      makeFile("sample_20kHz_run1.csv"),
      makeFile("sample_15kHz_20kHz_run2.csv"),
      makeFile("baseline_5kHz.tsv"),
    ];

    render(
      <InputFolderDialog
        folderName="measurements"
        allFiles={files}
        onLoad={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const andButton = screen.getByRole("button", { name: "AND" });
    const orButton = screen.getByRole("button", { name: "OR" });
    expect(andButton).toHaveAttribute("aria-pressed", "true");
    expect(orButton).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("4 of 4 files match")).toBeInTheDocument();

    // Mixed-case keywords confirm case-insensitive AND filtering.
    await user.type(screen.getByLabelText("Keywords"), "15KHZ, 20khz");

    expect(screen.getByText("1 of 4 files match")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Load 1 file" }),
    ).toBeInTheDocument();

    // Verify excluded rows carry the dim class while the match does not.
    expect(screen.getByText("sample_15kHz_20kHz_run2.csv")).not.toHaveClass(
      "is-filtered-out",
    );
    expect(screen.getByText("sample_15kHz_run1.csv")).toHaveClass(
      "is-filtered-out",
    );
    expect(screen.getByText("sample_20kHz_run1.csv")).toHaveClass(
      "is-filtered-out",
    );
    expect(screen.getByText("baseline_5kHz.tsv")).toHaveClass(
      "is-filtered-out",
    );
  });

  it("widens matches and updates aria-pressed when switching to OR mode", async () => {
    const user = userEvent.setup();
    const files = [
      makeFile("sample_15kHz_run1.csv"),
      makeFile("sample_20kHz_run1.csv"),
      makeFile("sample_15kHz_20kHz_run2.csv"),
      makeFile("baseline_5kHz.tsv"),
    ];

    render(
      <InputFolderDialog
        folderName="measurements"
        allFiles={files}
        onLoad={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Keywords"), "15kHz, 20kHz");
    expect(screen.getByText("1 of 4 files match")).toBeInTheDocument();

    const andButton = screen.getByRole("button", { name: "AND" });
    const orButton = screen.getByRole("button", { name: "OR" });
    await user.click(orButton);

    expect(orButton).toHaveAttribute("aria-pressed", "true");
    expect(andButton).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("3 of 4 files match")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Load 3 files" }),
    ).toBeInTheDocument();

    // Only the 5kHz file lacks both keywords.
    expect(screen.getByText("baseline_5kHz.tsv")).toHaveClass(
      "is-filtered-out",
    );
    expect(screen.getByText("sample_15kHz_run1.csv")).not.toHaveClass(
      "is-filtered-out",
    );
    expect(screen.getByText("sample_20kHz_run1.csv")).not.toHaveClass(
      "is-filtered-out",
    );
    expect(screen.getByText("sample_15kHz_20kHz_run2.csv")).not.toHaveClass(
      "is-filtered-out",
    );
  });

  it("disables Load when no files match the active filter", async () => {
    const user = userEvent.setup();
    const onLoad = vi.fn();
    const files = [
      makeFile("sample_15kHz_run1.csv"),
      makeFile("sample_20kHz_run1.csv"),
    ];

    render(
      <InputFolderDialog
        folderName="measurements"
        allFiles={files}
        onLoad={onLoad}
        onCancel={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Keywords"), "no-such-keyword");

    expect(screen.getByText("0 of 2 files match")).toBeInTheDocument();
    const loadButton = screen.getByRole("button", { name: "Load 0 files" });
    expect(loadButton).toBeDisabled();

    await user.click(loadButton);
    expect(onLoad).not.toHaveBeenCalled();
  });

  it("calls onLoad with only the filtered File instances", async () => {
    const user = userEvent.setup();
    const onLoad = vi.fn();
    const targetFile = makeFile("sample_15kHz_run1.csv");
    const files = [
      targetFile,
      makeFile("sample_20kHz_run1.csv"),
      makeFile("sample_15kHz_run2.csv"),
    ];

    render(
      <InputFolderDialog
        folderName="measurements"
        allFiles={files}
        onLoad={onLoad}
        onCancel={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Keywords"), "15kHz, run1");
    await user.click(screen.getByRole("button", { name: "Load 1 file" }));

    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(onLoad).toHaveBeenCalledWith([targetFile]);
  });

  it("calls onCancel when Cancel is clicked", async () => {
    const user = userEvent.setup();
    const onLoad = vi.fn();
    const onCancel = vi.fn();

    render(
      <InputFolderDialog
        folderName="measurements"
        allFiles={[makeFile("sample_15kHz_run1.csv")]}
        onLoad={onLoad}
        onCancel={onCancel}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onLoad).not.toHaveBeenCalled();
  });
});
