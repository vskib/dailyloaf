// Runs before the first paint, so opening the app never flashes the wrong theme or cat. src/ui/theme.ts does the rest;
// it is a file of its own because the content security policy allows no inline scripts.
var theme = null;
try {
  theme = localStorage.getItem("yuki-theme");
} catch (e) {}
if (theme !== "light" && theme !== "dark")
  theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
document.documentElement.dataset.theme = theme;
// The opening animation shows the chosen cat. src/ui/cat.ts keeps the choice, and anything unknown stays Yuki.
try {
  document.documentElement.dataset.cat =
    localStorage.getItem("yuki-cat") || "yuki";
} catch (e) {}
