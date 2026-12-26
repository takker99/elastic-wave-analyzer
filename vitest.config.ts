import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Dedicated Vitest config avoids running VitePWA during unit/UI tests.
  test: {
    projects: [
      {
        test: {
          name: "lib",
          environment: "node",
          include: ["src/lib/**/*.test.ts"],
        },
      },
      {
        plugins: [react()],
        test: {
          name: "components",
          environment: "jsdom",
          include: ["src/components/**/*.test.tsx"],
          setupFiles: ["./src/test/setup.ts"],
        },
      },
    ],
  },
});
