import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ImportSpec } from "../types";
import ImportMappingDialog, {
  type MappingRequest,
} from "./ImportMappingDialog";

const BASE_SPEC: ImportSpec = {
  delimiter: ",",
  skipLines: 1,
  timeColumn: 0,
  transmitterColumn: 1,
  receiverColumn: 2,
  timeUnit: "us",
  transmitterVoltageUnit: "V",
  receiverVoltageUnit: "V",
};

const VALID_CSV = [
  "Time,Tx,Rx",
  "0,1.0,0.5",
  "1,2.0,1.0",
  "2,1.5,0.75",
  "3,0.5,0.25",
].join("\n");

const VALID_SEMICOLON_CSV = [
  "Time;Tx;Rx",
  "0;1.0;0.5",
  "1;2.0;1.0",
  "2;1.5;0.75",
  "3;0.5;0.25",
].join("\n");

const VALID_TSV = [
  "Time\tTx\tRx",
  "0\t1.0\t0.5",
  "1\t2.0\t1.0",
  "2\t1.5\t0.75",
].join("\n");

/** Builds a MappingRequest with sensible defaults for a single synthetic file. */
function makeRequest(overrides: Partial<MappingRequest> = {}): MappingRequest {
  return {
    pendingCount: 2,
    previewFile: { fileName: "sample.csv", text: VALID_CSV },
    initialSpec: BASE_SPEC,
    columns: ["Time", "Tx", "Rx"],
    autoDetected: true,
    rememberedSpec: null,
    groupIndex: 1,
    groupTotal: 1,
    ...overrides,
  };
}

describe("ImportMappingDialog", () => {
  it("shows live preview stats and table and enables confirm for valid CSV", () => {
    render(
      <ImportMappingDialog
        request={makeRequest()}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Confirm import mapping" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("sample.csv — first 5 of 5 lines"),
    ).toBeInTheDocument();
    // 4 samples spanning 0..3 us -> span 3.0 us, dt 1.0 us per sample.
    expect(
      screen.getByText("4 samples · span 3.0 µs · ≈1.0 µs per sample"),
    ).toBeInTheDocument();

    const table = screen.getByRole("table");
    const rows = within(table).getAllByRole("row");
    // 1 header row + 4 data rows.
    expect(rows).toHaveLength(5);
    expect(
      within(rows[1])
        .getAllByRole("cell")
        .map((c) => c.textContent),
    ).toEqual(["0.000", "1.000e+0", "5.000e-1"]);

    expect(
      screen.getByRole("button", { name: "Apply mapping and load" }),
    ).toBeEnabled();
  });

  it("shows an error and disables confirm when the delimiter does not match", () => {
    const { container } = render(
      <ImportMappingDialog
        request={makeRequest({
          initialSpec: { ...BASE_SPEC, delimiter: ";" },
        })}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const error = container.querySelector(".mapping-error");
    expect(error).not.toBeNull();
    expect(error?.textContent?.trim().length).toBeGreaterThan(0);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Apply mapping and load" }),
    ).toBeDisabled();
  });

  it("updates preview when delimiter and units change and passes updated spec to onConfirm", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(
      <ImportMappingDialog
        request={makeRequest({
          previewFile: { fileName: "semi.csv", text: VALID_SEMICOLON_CSV },
          initialSpec: { ...BASE_SPEC, delimiter: "," },
        })}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );

    const applyButton = screen.getByRole("button", {
      name: "Apply mapping and load",
    });
    expect(applyButton).toBeDisabled();

    await user.selectOptions(screen.getByLabelText("Delimiter"), ";");
    expect(applyButton).toBeEnabled();
    expect(
      screen.getByText("4 samples · span 3.0 µs · ≈1.0 µs per sample"),
    ).toBeInTheDocument();

    // Switching time to ms scales 0..3 -> 0..3000 us; mV scales Tx 1.0 -> 1.0e-3 V.
    await user.selectOptions(screen.getByLabelText("Time unit"), "ms");
    await user.selectOptions(
      screen.getByLabelText("Voltage unit for transmitter"),
      "mV",
    );

    expect(
      screen.getByText("4 samples · span 3000.0 µs · ≈1000.0 µs per sample"),
    ).toBeInTheDocument();
    const secondDataRow = within(screen.getByRole("table")).getAllByRole(
      "row",
    )[2];
    expect(
      within(secondDataRow)
        .getAllByRole("cell")
        .map((c) => c.textContent),
    ).toEqual(["1000.000", "2.000e-3", "1.000e+0"]);

    await user.click(applyButton);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith({
      ...BASE_SPEC,
      delimiter: ";",
      timeUnit: "ms",
      transmitterVoltageUnit: "mV",
    });
  });

  it("hides raw file preview in edit mode and allows saving changes", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(
      <ImportMappingDialog
        request={makeRequest({
          pendingCount: 0,
          previewFile: null,
        })}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Import mapping" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Saved mapping")).toBeInTheDocument();
    expect(screen.queryByText(/first .* of .* lines/)).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();

    const saveButton = screen.getByRole("button", { name: "Save mapping" });
    expect(saveButton).toBeEnabled();

    await user.selectOptions(
      screen.getByLabelText("Voltage unit for receiver"),
      "mV",
    );
    await user.click(saveButton);

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith({
      ...BASE_SPEC,
      receiverVoltageUnit: "mV",
    });
  });

  it("applies remembered spec when clicking Prefill last confirmed mapping", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const rememberedSpec: ImportSpec = {
      ...BASE_SPEC,
      delimiter: "\t",
      timeUnit: "us",
    };

    render(
      <ImportMappingDialog
        request={makeRequest({
          previewFile: { fileName: "tab.tsv", text: VALID_TSV },
          initialSpec: { ...BASE_SPEC, delimiter: "," },
          rememberedSpec,
        })}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );

    const applyButton = screen.getByRole("button", {
      name: "Apply mapping and load",
    });
    expect(applyButton).toBeDisabled();

    await user.click(
      screen.getByRole("button", { name: "Prefill last confirmed mapping" }),
    );

    expect(
      screen.getByText("3 samples · span 2.0 µs · ≈1.0 µs per sample"),
    ).toBeInTheDocument();
    expect(applyButton).toBeEnabled();

    await user.click(applyButton);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith(rememberedSpec);
  });

  it("calls onCancel when clicking Cancel", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();

    render(
      <ImportMappingDialog
        request={makeRequest()}
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
