import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Notice } from "../types";
import NotificationsErrorsPanel from "./NotificationsErrorsPanel";

describe("NotificationsErrorsPanel", () => {
  it("renders empty placeholder with no list items when both lists are empty", () => {
    render(<NotificationsErrorsPanel errors={[]} notices={[]} />);

    expect(screen.getByText("No events yet.")).toBeInTheDocument();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("renders notices in reverse-chronological order with kind classes", () => {
    // IDs are non-sequential to confirm sorting uses id rather than array order.
    const notices: Notice[] = [
      { id: 2, kind: "info", text: "Loaded file" },
      { id: 5, kind: "success", text: "Saved results" },
      { id: 1, kind: "cancel", text: "Pick canceled" },
      { id: 4, kind: "warning", text: "Trim clamped" },
      { id: 3, kind: "error", text: "Notice error" },
    ];

    render(<NotificationsErrorsPanel errors={[]} notices={notices} />);

    expect(screen.queryByText("No events yet.")).not.toBeInTheDocument();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(5);

    // Highest notice id must appear first in descending order.
    expect(items.map((el) => el.textContent)).toEqual([
      "Saved results",
      "Trim clamped",
      "Notice error",
      "Loaded file",
      "Pick canceled",
    ]);
    expect(items.map((el) => el.className)).toEqual([
      "notification-item notification-success",
      "notification-item notification-warning",
      "notification-item notification-error",
      "notification-item notification-info",
      "notification-item notification-cancel",
    ]);
  });

  it("renders validation errors with notification-error class below notices", () => {
    const notices: Notice[] = [{ id: 1, kind: "info", text: "First notice" }];
    const errors = ["Invalid trim range"];

    render(<NotificationsErrorsPanel errors={errors} notices={notices} />);

    const items = screen.getAllByRole("listitem");
    expect(items.map((el) => el.textContent)).toEqual([
      "First notice",
      "Invalid trim range",
    ]);
    // Validation errors receive non-positive synthetic ids so notices stay above them.
    expect(items[0]).toHaveClass("notification-item", "notification-info");
    expect(items[1]).toHaveClass("notification-item", "notification-error");
  });

  it("keeps multiple validation errors in input order below sorted notices", () => {
    const notices: Notice[] = [
      { id: 1, kind: "info", text: "Older notice" },
      { id: 3, kind: "success", text: "Newer notice" },
    ];
    // Synthetic ids 0, -1, -2 sort descending, preserving array order.
    const errors = ["Error one", "Error two", "Error three"];

    render(<NotificationsErrorsPanel errors={errors} notices={notices} />);

    const items = screen.getAllByRole("listitem");
    expect(items.map((el) => el.textContent)).toEqual([
      "Newer notice",
      "Older notice",
      "Error one",
      "Error two",
      "Error three",
    ]);
    for (const item of items.slice(2)) {
      expect(item).toHaveClass("notification-item", "notification-error");
    }
  });
});
