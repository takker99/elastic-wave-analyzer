import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ImportsExportsPanel from "./ImportsExportsPanel";

// Build default props with mock callbacks so each test overrides only what it checks.
function makeProps(
  overrides: Partial<Parameters<typeof ImportsExportsPanel>[0]> = {},
): Parameters<typeof ImportsExportsPanel>[0] {
  return {
    onSelectFiles: vi.fn(),
    onSelectInputFolder: vi.fn(),
    canExport: false,
    autoDownloadPng: false,
    onDownloadCsv: vi.fn(),
    onSetAutoDownloadPng: vi.fn(),
    onEditImportMapping: vi.fn(),
    outputFolderName: null,
    onSelectOutputFolder: vi.fn(),
    onChangeOutputFolder: vi.fn(),
    ...overrides,
  };
}

describe("ImportsExportsPanel", () => {
  it("calls onSelectFiles with uploaded files", async () => {
    const user = userEvent.setup();
    const onSelectFiles = vi.fn();
    const { container } = render(
      <ImportsExportsPanel {...makeProps({ onSelectFiles })} />,
    );

    // Target the regular file input, not the webkitdirectory folder input.
    const fileInput = container.querySelector(
      'input[type="file"][multiple]',
    ) as HTMLInputElement;
    const files = [
      new File(["t,v\n0,1\n"], "a.csv", { type: "text/csv" }),
      new File(["t,v\n0,2\n"], "b.csv", { type: "text/csv" }),
    ];

    await user.upload(fileInput, files);

    expect(onSelectFiles).toHaveBeenCalledTimes(1);
    expect(onSelectFiles).toHaveBeenCalledWith(files);
  });

  it("disables CSV export button when canExport is false", () => {
    render(<ImportsExportsPanel {...makeProps({ canExport: false })} />);

    expect(
      screen.getByRole("button", { name: "Download results (CSV)" }),
    ).toBeDisabled();
  });

  it("enables CSV export button and calls onDownloadCsv when canExport is true", async () => {
    const user = userEvent.setup();
    const onDownloadCsv = vi.fn();
    render(
      <ImportsExportsPanel
        {...makeProps({ canExport: true, onDownloadCsv })}
      />,
    );

    const button = screen.getByRole("button", {
      name: "Download results (CSV)",
    });
    expect(button).toBeEnabled();

    await user.click(button);

    expect(onDownloadCsv).toHaveBeenCalledTimes(1);
  });

  it("calls onSetAutoDownloadPng with true when toggled from off", async () => {
    const user = userEvent.setup();
    const onSetAutoDownloadPng = vi.fn();
    render(
      <ImportsExportsPanel
        {...makeProps({ autoDownloadPng: false, onSetAutoDownloadPng })}
      />,
    );

    const checkbox = screen.getByRole("checkbox");
    await user.click(checkbox);

    expect(onSetAutoDownloadPng).toHaveBeenCalledTimes(1);
    expect(onSetAutoDownloadPng).toHaveBeenCalledWith(true);
  });

  it("calls onSetAutoDownloadPng with false when toggled from on", async () => {
    const user = userEvent.setup();
    const onSetAutoDownloadPng = vi.fn();
    render(
      <ImportsExportsPanel
        {...makeProps({ autoDownloadPng: true, onSetAutoDownloadPng })}
      />,
    );

    const checkbox = screen.getByRole("checkbox");
    await user.click(checkbox);

    expect(onSetAutoDownloadPng).toHaveBeenCalledTimes(1);
    expect(onSetAutoDownloadPng).toHaveBeenCalledWith(false);
  });

  it("calls onEditImportMapping when clicking Import mapping…", async () => {
    const user = userEvent.setup();
    const onEditImportMapping = vi.fn();
    render(<ImportsExportsPanel {...makeProps({ onEditImportMapping })} />);

    await user.click(screen.getByRole("button", { name: "Import mapping…" }));

    expect(onEditImportMapping).toHaveBeenCalledTimes(1);
  });

  it("shows Select output folder button when outputFolderName is null", async () => {
    const user = userEvent.setup();
    const onSelectOutputFolder = vi.fn();
    render(
      <ImportsExportsPanel
        {...makeProps({ outputFolderName: null, onSelectOutputFolder })}
      />,
    );

    expect(
      screen.queryByRole("button", { name: "Change folder" }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Select output folder" }),
    );

    expect(onSelectOutputFolder).toHaveBeenCalledTimes(1);
  });

  it("shows folder name and Change folder button when outputFolderName is set", async () => {
    const user = userEvent.setup();
    const onChangeOutputFolder = vi.fn();
    render(
      <ImportsExportsPanel
        {...makeProps({
          outputFolderName: "exports-2026",
          onChangeOutputFolder,
        })}
      />,
    );

    expect(screen.getByText("exports-2026")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Select output folder" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Change folder" }));

    expect(onChangeOutputFolder).toHaveBeenCalledTimes(1);
  });
});
