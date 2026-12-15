export const VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPosition;
layout(location = 1) in vec2 aUv;

out vec2 vUv;

void main() {
  vUv = aUv;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uImage;
uniform vec2 uCropOrigin;
uniform vec2 uCropSize;
uniform int uRotation;
uniform vec2 uFlip;
uniform vec2 uSourceSize;
uniform float uSeed;

uniform float uExposure;
uniform float uContrast;
uniform float uHighlights;
uniform float uShadows;
uniform float uTemperature;
uniform float uTint;
uniform float uVibrance;
uniform float uSaturation;
uniform float uFade;
uniform float uGrain;
uniform float uVignette;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  // vUv and crop coordinates use a top-left origin.
  vec2 p = uCropOrigin + vUv * uCropSize;

  if (uFlip.x > 0.5) p.x = 1.0 - p.x;
  if (uFlip.y > 0.5) p.y = 1.0 - p.y;

  vec2 srcUv;
  if (uRotation == 0) {
    srcUv = p;
  } else if (uRotation == 1) {
    srcUv = vec2(p.y, 1.0 - p.x);
  } else if (uRotation == 2) {
    srcUv = vec2(1.0 - p.x, 1.0 - p.y);
  } else {
    srcUv = vec2(1.0 - p.y, p.x);
  }

  // UVs are top-left origin and match the uploaded texture directly.
  // Orientation lives in the quad UVs instead of UNPACK_FLIP_Y_WEBGL
  // (Chrome ignores that flag for ImageBitmap sources).
  vec3 col = texture(uImage, srcUv).rgb;

  // White balance.
  col.r += uTemperature * 0.08 + uTint * 0.03;
  col.g -= uTint * 0.06;
  col.b -= uTemperature * 0.08;
  col.b += uTint * 0.03;

  // Exposure (a gentle gamma-friendly approximation in sRGB space).
  col *= pow(2.0, uExposure * 0.7);

  // Highlights and shadows, masked by luminance.
  float luma = dot(clamp(col, 0.0, 1.0), LUMA);
  float shadowMask = smoothstep(0.58, 0.0, luma);
  float highlightMask = smoothstep(0.42, 1.0, luma);
  col += vec3(uShadows * shadowMask * 0.22);
  col += vec3(uHighlights * highlightMask * 0.18);

  // Contrast around mid-gray.
  col = (col - 0.5) * (1.0 + uContrast * 0.85) + 0.5;
  col = clamp(col, 0.0, 1.0);

  // Saturation then vibrance (vibrance protects already-saturated pixels).
  luma = dot(col, LUMA);
  col = mix(vec3(luma), col, 1.0 + uSaturation);

  float maxC = max(col.r, max(col.g, col.b));
  float minC = min(col.r, min(col.g, col.b));
  float chroma = clamp(maxC - minC, 0.0, 1.0);
  luma = dot(clamp(col, 0.0, 1.0), LUMA);
  col = mix(vec3(luma), col, 1.0 + uVibrance * (1.0 - chroma * 0.7));

  // Fade lifts blacks and compresses contrast for a matte finish.
  col = mix(col, col * 0.88 + 0.1, uFade);

  // Fine film grain anchored to source image space so it keeps the same
  // visual size in the preview and in the full-resolution export.
  vec2 grainCoord = floor(srcUv * uSourceSize);
  float noise = hash(grainCoord + vec2(uSeed, uSeed * 1.7));
  col += (noise - 0.5) * uGrain * 0.16 * (1.0 - 0.4 * luma);

  // Vignette based on output framing.
  vec2 q = vUv - 0.5;
  float dist = length(q) * 1.41421356;
  float vigMask = smoothstep(0.34, 0.96, dist);
  col *= 1.0 - vigMask * uVignette * 0.62;

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`
