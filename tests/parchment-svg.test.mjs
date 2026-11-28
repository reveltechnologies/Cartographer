import assert from "node:assert/strict";
import test from "node:test";

import {
  parseViewBoxDimensions,
  prepareSvgForParchment,
  sanitizeSvgMarkup,
} from "../src/svgSanitizer.ts";

test("sanitizeSvgMarkup strips scripts, event handlers, foreignObject, and external URLs while keeping internal refs", () => {
  const dirty = `
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" onload="alert(1)">
      <defs>
        <linearGradient id="inkGrad"><stop offset="0%" stop-color="#111"/></linearGradient>
      </defs>
      <script>window.pwned = true;</script>
      <foreignObject width="100" height="100"><div xmlns="http://www.w3.org/1999/xhtml">bad</div></foreignObject>
      <a href="javascript:alert(2)"><rect width="10" height="10" onclick="evil()" fill="url(#inkGrad)"/></a>
      <image xlink:href="https://evil.example/track.png" width="50" height="50"/>
      <path d="M0 0 L10 10" style="fill: url(https://evil.example/x); stroke: url(#inkGrad);" />
    </svg>
  `;

  const result = sanitizeSvgMarkup(dirty);
  assert.equal(result.intrinsicWidth, 800);
  assert.equal(result.intrinsicHeight, 600);
  assert.equal(/<script/i.test(result.svg), false);
  assert.equal(/<foreignObject/i.test(result.svg), false);
  assert.equal(/\bonload\s*=/i.test(result.svg), false);
  assert.equal(/\bonclick\s*=/i.test(result.svg), false);
  assert.equal(/javascript:/i.test(result.svg), false);
  assert.equal(/https:\/\/evil\.example/i.test(result.svg), false);
  assert.ok(result.svg.includes("url(#inkGrad)"));
  assert.ok(result.svg.includes('viewBox="0 0 800 600"'));
});

test("prepareSvgForParchment extracts intrinsic dimensions and aspect ratio from F13 viewBox", () => {
  const f13Svg =
    '<svg xmlns="http://www.w3.org/2000/svg" version="1.0" width="1024" height="672" viewBox="0 0 1024 672" preserveAspectRatio="xMidYMid meet"><path d="M0 0 L100 100" fill="#222"/></svg>';

  const prepared = prepareSvgForParchment(f13Svg);
  assert.equal(prepared.intrinsicWidth, 1024);
  assert.equal(prepared.intrinsicHeight, 672);
  assert.ok(Math.abs(prepared.aspectRatio - 1024 / 672) < 1e-6);
  assert.ok(prepared.dataUrl.startsWith("data:image/svg+xml;charset=utf-8,"));
});

test("parseViewBoxDimensions handles valid and malformed viewBox values cleanly", () => {
  assert.deepEqual(parseViewBoxDimensions("0 0 512 256"), { width: 512, height: 256 });
  assert.deepEqual(parseViewBoxDimensions("-10, -20, 400, 300"), {
    width: 400,
    height: 300,
  });
  assert.equal(parseViewBoxDimensions("0 0 0 100"), undefined);
  assert.equal(parseViewBoxDimensions("invalid"), undefined);
  assert.throws(() => sanitizeSvgMarkup("<div>not an svg</div>"));
});
