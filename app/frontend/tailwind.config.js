/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Graphite ramp. The chrome stays grey; color lives in the trace,
        // the context families and the globe.
        bg: {
          deep: "#0f0f10",   // header, side panes, drawer bars
          base: "#141415",   // chat column, page
          panel: "#19191b",  // cards
          elev: "#232325",   // inputs, active rows, raised controls
        },
        text: {
          primary: "#ededed",
          secondary: "#a1a1a6",
          muted: "#85858b",
        },
        line: "rgba(237, 237, 237, 0.08)",
        // Oracle red is the brand mark only.
        brand: "#f80000",
        danger: "#e5484d",
        positive: "#4cc38a",
        // Context families: one hue per kind of thing that enters the prompt.
        // Used as small dots in the trace and the memory pane, never on chrome.
        family: {
          tool: "#c9a45c",
          memory: "#5fae94",
          skill: "#7a9cc6",
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', "-apple-system", "BlinkMacSystemFont", '"Segoe UI"', "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "Menlo", "Consolas", "monospace"],
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};
