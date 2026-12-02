"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

/* The editor widgets and the app shell share the sx- prefix. These class names are used by both,
   so editor.css must only style them inside .sx-wg (widgets) or .sx-q (runner), never globally. */
test("editor.css does not restyle shell classes globally", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "sentence-express", "editor.css"), "utf8");
  const rules = css.split("}").map((r) => r.split("{")[0].trim()).filter(Boolean);
  ["sx-tile", "sx-card", "sx-car", "sx-train", "sx-actions"].forEach((cls) => {
    rules.forEach((sel) => {
      sel.split(",").map((s) => s.trim()).forEach((one) => {
        if (new RegExp("\\." + cls + "(?![a-z-])").test(one)) {
          assert.ok(/\.sx-(wg|q) /.test(one), "unscoped " + one);
        }
      });
    });
  });
});
