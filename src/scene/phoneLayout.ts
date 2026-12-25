export const PHONE_STACK_BREAKPOINT = 900;
export const PHONE_VIEW_HEIGHT_RATIO = 0.638;
export const PHONE_VIEW_WIDTH_RATIO = 0.311;

export const PHRASE_BOX_PAD_X = 4;
export const PHRASE_BOX_PAD_Y = 4;
export const STACKED_EDGE_PAD = 4;
export const STACKED_LINE_GAP = 2;
export const STACKED_TOP = 76;
export const STACKED_BOTTOM = 58;
export const STACKED_PHONE_GAP = 4;
export const STACKED_PHONE_MARGIN_X = 8;
export const STACKED_PHONE_MARGIN_Y = 6;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function isPhoneStacked(width: number, height: number) {
  return width <= PHONE_STACK_BREAKPOINT && width <= height;
}

function stackedBlockHeights(width: number) {
  const row = (font: number) => Math.ceil(font) + PHRASE_BOX_PAD_Y * 2;
  const greet = row(13);
  const name = row(clamp(width * 0.054, 18, 24));
  const dev = row(clamp(width * 0.036, 13, 16));
  const focus = row(clamp(width * 0.05, 17, 22));

  return {
    left: greet + STACKED_LINE_GAP + name + STACKED_LINE_GAP + name,
    right: dev + STACKED_LINE_GAP + focus + STACKED_LINE_GAP + focus,
  };
}

export function phoneFitScale(width: number, height: number) {
  if (!isPhoneStacked(width, height)) return 1;

  const visibleHeight = height * PHONE_VIEW_HEIGHT_RATIO;
  if (visibleHeight <= 0) return 1;

  const blocks = stackedBlockHeights(width);
  const topBlockEnd = STACKED_TOP + STACKED_EDGE_PAD + blocks.left;
  const bottomBlockStart = height - STACKED_BOTTOM - STACKED_EDGE_PAD - blocks.right;
  const half = height / 2;
  const halfFit = Math.min(
    half - topBlockEnd - STACKED_PHONE_GAP - STACKED_PHONE_MARGIN_Y,
    bottomBlockStart - STACKED_PHONE_GAP - half - STACKED_PHONE_MARGIN_Y,
  );

  return clamp((halfFit * 2) / visibleHeight, 0.5, 1);
}
