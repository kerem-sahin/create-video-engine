// All verify thresholds live here. Change them here, nowhere else.

// first-frame / blank-stretch: a sampled frame counts as blank when its luma
// range (YMAX - YMIN, 8-bit) is tiny (near-uniform: any single colour) or
// when even its brightest pixel is near black.
export const UNIFORM_LUMA_RANGE = 6;
export const NEAR_BLACK_YMAX = 32;

// Sampling rate (frames per second) for the signalstats pass.
export const SAMPLE_FPS = 10;

// blank-stretch
export const BLANK_MIN_SECONDS = 0.5;   // warn from here
export const BLANK_FAIL_SECONDS = 1.0;  // fail from here
export const BLANK_IGNORE_TAIL_SECONDS = 0.5; // final fade-out is allowed
export const BLACKDETECT_PIX_TH = 0.02;
export const BLACKDETECT_PIC_TH = 0.98;

// frozen-stretch
export const FREEZE_WARN_SECONDS = 2;
export const FREEZE_FAIL_SECONDS = 3;
export const FREEZE_NOISE_DB = -60;
// A freeze that runs to the end of the video is an end card: fail only past this.
export const FREEZE_END_HOLD_FAIL_SECONDS = 5;
export const FREEZE_END_TOLERANCE_SECONDS = 0.15;

// duration
export const DEFAULT_FPS = 30;
export const FRAME_COUNT_TOLERANCE = 1;

// loudness (warn only). Only comparable on ffmpeg 8.0.1.
export const LOUDNESS_MIN_LUFS = -16;
export const LOUDNESS_MAX_LUFS = -12;
export const TRUE_PEAK_MAX_DBTP = -1;

// contact sheet
export const SHEET_MAX_WIDTH = 2400;
export const SHEET_MAX_COLS = 8;
export const SHEET_MAX_FRAMES = 96;

// layer 1
export const HF_CHECK_TIMEOUT_MS = 10 * 60 * 1000;
