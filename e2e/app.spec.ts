import { expect, type Locator, test } from "@playwright/test";

const EXPECTED_CSV_HEADER =
  "File_Name,Trig_Start(us),Trig_Peak(us),Rec_Start(us),Rec_Peak(us),deltaT_STS(us),deltaT_PTP(us),deltaT_STS_corrected(us),deltaT_PTP_corrected(us),velocity_STS(m/s),velocity_PTP(m/s),Distance(mm)";

/**
 * Build a deterministic 200-sample synthetic waveform CSV (dt = 2 us).
 * Trigger pulses around 100-120 us and Receiver pulses around 250-270 us
 * so auto-detection and manual clicks are cleanly separated.
 */
function makeSyntheticWaveformCsv(shiftUs = 0): string {
  const lines = ["Time [s], Transmitter [V], Receiver [V]"];
  const samples = 200;
  const dtUs = 2;
  for (let i = 0; i < samples; i++) {
    const tUs = i * dtUs;
    const tSec = tUs * 1e-6;
    // Gaussian-like pulse centered at 120 us (TX) and 270 + shiftUs (RX).
    const tx = 0.5 * Math.exp(-((tUs - 120) ** 2) / (2 * 8 ** 2));
    const rx = 0.8 * Math.exp(-((tUs - (270 + shiftUs)) ** 2) / (2 * 10 ** 2));
    lines.push(`${tSec.toExponential(6)},${tx.toFixed(6)},${rx.toFixed(6)}`);
  }
  return `${lines.join("\n")}\n`;
}

/** Read a Node readable stream into a UTF-8 string. */
async function readStreamText(stream: NodeJS.ReadableStream): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf-8");
}

/**
 * Wait until uPlot finishes sizing a plot overlay, then click a
 * relative position inside the drawable plot area.
 */
async function clickPlotOverlay(
  overlay: Locator,
  rx: number,
  ry: number,
): Promise<void> {
  let box: { x: number; y: number; width: number; height: number } | null =
    null;
  await expect
    .poll(async () => {
      box = await overlay.boundingBox();
      return !!box && box.width > 50 && box.height > 20;
    })
    .toBe(true);
  if (!box) {
    throw new Error("Plot overlay bounding box remained null");
  }
  const rect = box as { x: number; y: number; width: number; height: number };
  await overlay.click({
    position: {
      x: rect.width * rx,
      y: rect.height * ry,
    },
  });
}

test.describe("Elastic Wave Analyzer E2E", () => {
  test("boots cleanly with empty state and disabled export", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "Elastic Wave Analyzer" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Download results (CSV)" }),
    ).toBeDisabled();
    await expect(
      page.getByText("No data loaded. Please select a data file."),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("imports synthetic CSV, confirms mapping, and renders two uPlot canvases", async ({
    page,
  }) => {
    await page.goto("/");
    const csv = makeSyntheticWaveformCsv();

    await page.locator('input[type="file"][multiple]').setInputFiles([
      {
        name: "wave_1.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(csv, "utf-8"),
      },
    ]);

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("200 samples")).toBeVisible();

    await dialog
      .getByRole("button", { name: "Apply mapping and load" })
      .click();
    await expect(dialog).toBeHidden();

    // Two uPlot canvases should mount with non-zero rendered dimensions.
    const canvases = page.locator(".chart-stack canvas");
    await expect(canvases).toHaveCount(2);
    for (let i = 0; i < 2; i++) {
      const box = await canvases.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box?.width ?? 0).toBeGreaterThan(100);
      expect(box?.height ?? 0).toBeGreaterThan(50);
    }

    await expect(page.locator(".results-table")).toContainText("wave_1.csv");
  });

  test("preserves manual pick on Zoom+ with auto-detection and exports CSV", async ({
    page,
  }) => {
    // Remove showSaveFilePicker so export uses the <a download> path.
    await page.addInitScript(() => {
      Reflect.deleteProperty(globalThis, "showSaveFilePicker");
    });

    await page.goto("/");

    // Arm Trigger auto-detection before upload so it runs on initial load
    // without racing the subsequent manual click.
    const triggerCard = page
      .locator(".settings-inline-card")
      .filter({ hasText: "Trigger auto-detection" });
    await triggerCard.locator("label.toggle-switch").click();
    await expect(triggerCard.locator('input[type="checkbox"]')).toBeChecked();

    const file1 = makeSyntheticWaveformCsv(0);
    const file2 = makeSyntheticWaveformCsv(10);

    await page.locator('input[type="file"][multiple]').setInputFiles([
      {
        name: "wave_1.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(file1, "utf-8"),
      },
      {
        name: "wave_2.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(file2, "utf-8"),
      },
    ]);

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog
      .getByRole("button", { name: "Apply mapping and load" })
      .click();
    await expect(dialog).toBeHidden();

    const overlays = page.locator(".u-over");
    await expect(overlays).toHaveCount(2);

    // Manually click the Trigger plot at 55% width (~220 us, later than auto ~106 us).
    await clickPlotOverlay(overlays.nth(0), 0.55, 0.5);

    // Zoom+ must keep the manual Trigger pick instead of re-running auto-detection.
    await page.getByRole("button", { name: /Zoom\+/ }).click();
    await expect(page.getByText("Zoom: 70%")).toBeVisible();

    // Pick Receiver Start on the lower plot so all four picks exist.
    await clickPlotOverlay(overlays.nth(1), 0.6, 0.5);

    // Confirm file 1 and cancel file 2.
    await page.getByRole("button", { name: /Confirm & Next/ }).click();
    await page.getByRole("button", { name: /Cancel & Next/ }).click();

    const exportBtn = page.getByRole("button", {
      name: "Download results (CSV)",
    });
    await expect(exportBtn).toBeEnabled();

    const downloadPromise = page.waitForEvent("download");
    await exportBtn.click();
    const download = await downloadPromise;
    const stream = await download.createReadStream();
    if (!stream) {
      throw new Error("Expected download stream");
    }
    const csvText = await readStreamText(stream);

    const lines = csvText.trim().split("\n");
    expect(lines[0]).toBe(EXPECTED_CSV_HEADER);
    expect(lines).toHaveLength(3);

    const row1Cols = lines[1].split(",");
    expect(row1Cols[0]).toBe("wave_1.csv");
    const trigStartUs = Number(row1Cols[1]);
    // Manual click (~220 us) must survive Zoom+, not revert to auto (~106 us).
    expect(trigStartUs).toBeGreaterThan(150);

    const row2Cols = lines[2].split(",");
    expect(row2Cols[0]).toBe("wave_2.csv");
    expect(row2Cols[1]).toBe("");
  });
});
