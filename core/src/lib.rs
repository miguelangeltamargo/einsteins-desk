//! Einstein's Desk core, compiled to WebAssembly.
//!
//! The browser hands us a small RGBA screenshot of a page's top (already cut to
//! about 2x the final size by the browser's own scaler). We:
//!   1. box-filter it down to the final bite size (sharper than a canvas resize
//!      at big ratios, and no extra canvas memory), and
//!   2. compute a 64-bit perceptual fingerprint (dHash) so the extension can skip
//!      saving a bite that looks the same as the one it already has.
//!
//! The JS side talks to these functions through raw pointers into wasm memory:
//! `alloc` a buffer, copy pixels in, call, read pixels out, `dealloc`.

use std::mem;

/// Reserve `len` bytes in wasm memory and return a pointer to them.
#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let mut buf = Vec::<u8>::with_capacity(len);
    let ptr = buf.as_mut_ptr();
    mem::forget(buf);
    ptr
}

/// Free a buffer returned by `alloc`.
///
/// # Safety
/// `ptr` and `len` must come from one earlier `alloc` call, freed once.
#[no_mangle]
pub unsafe extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    drop(Vec::from_raw_parts(ptr, 0, len));
}

/// Shrink an RGBA image from `sw`x`sh` to `dw`x`dh` by averaging each source box.
///
/// # Safety
/// `src` must hold `sw*sh*4` bytes and `dst` must hold `dw*dh*4` bytes.
#[no_mangle]
pub unsafe extern "C" fn downscale(src: *const u8, sw: u32, sh: u32, dst: *mut u8, dw: u32, dh: u32) {
    let (sw, sh, dw, dh) = (sw as usize, sh as usize, dw as usize, dh as usize);
    let src = std::slice::from_raw_parts(src, sw * sh * 4);
    let dst = std::slice::from_raw_parts_mut(dst, dw * dh * 4);
    downscale_rgba(src, sw, sh, dst, dw, dh);
}

/// 64-bit difference hash of an RGBA image. Similar-looking images give hashes
/// that differ in only a few bits.
///
/// # Safety
/// `src` must hold `w*h*4` bytes.
#[no_mangle]
pub unsafe extern "C" fn dhash(src: *const u8, w: u32, h: u32) -> u64 {
    let (w, h) = (w as usize, h as usize);
    dhash_rgba(std::slice::from_raw_parts(src, w * h * 4), w, h)
}

/// How many bits differ between two fingerprints (0 = identical).
#[no_mangle]
pub extern "C" fn hamming(a: u64, b: u64) -> u32 {
    (a ^ b).count_ones()
}

/// Bounds of the source span that covers destination index `i`.
fn span(i: usize, src: usize, dst: usize) -> (usize, usize) {
    let a = i * src / dst;
    let b = ((i + 1) * src / dst).max(a + 1).min(src);
    (a, b)
}

pub fn downscale_rgba(src: &[u8], sw: usize, sh: usize, dst: &mut [u8], dw: usize, dh: usize) {
    if sw == 0 || sh == 0 || dw == 0 || dh == 0 {
        return;
    }
    for dy in 0..dh {
        let (y0, y1) = span(dy, sh, dh);
        for dx in 0..dw {
            let (x0, x1) = span(dx, sw, dw);
            let mut acc = [0u32; 4];
            for y in y0..y1 {
                let row = &src[(y * sw + x0) * 4..(y * sw + x1) * 4];
                for px in row.chunks_exact(4) {
                    for c in 0..4 {
                        acc[c] += px[c] as u32;
                    }
                }
            }
            let n = ((y1 - y0) * (x1 - x0)) as u32;
            let o = (dy * dw + dx) * 4;
            for c in 0..4 {
                dst[o + c] = ((acc[c] + n / 2) / n) as u8;
            }
        }
    }
}

pub fn dhash_rgba(src: &[u8], w: usize, h: usize) -> u64 {
    // Shrink to 9x8, convert to brightness, then compare each pixel to its right neighbour.
    let mut small = [0u8; 9 * 8 * 4];
    downscale_rgba(src, w, h, &mut small, 9, 8);
    let luma = |x: usize, y: usize| {
        let p = &small[(y * 9 + x) * 4..];
        (p[0] as u32 * 299 + p[1] as u32 * 587 + p[2] as u32 * 114) / 1000
    };
    let mut hash = 0u64;
    for y in 0..8 {
        for x in 0..8 {
            hash = (hash << 1) | (luma(x, y) > luma(x + 1, y)) as u64;
        }
    }
    hash
}

#[cfg(test)]
mod tests {
    use super::*;

    fn solid(w: usize, h: usize, rgba: [u8; 4]) -> Vec<u8> {
        rgba.iter().copied().cycle().take(w * h * 4).collect()
    }

    fn gradient(w: usize, h: usize, flip: bool) -> Vec<u8> {
        let mut v = Vec::with_capacity(w * h * 4);
        for _y in 0..h {
            for x in 0..w {
                let g = (x * 255 / (w - 1)) as u8;
                let g = if flip { 255 - g } else { g };
                v.extend_from_slice(&[g, g, g, 255]);
            }
        }
        v
    }

    #[test]
    fn downscale_averages_boxes() {
        // 2x2 -> 1x1: black, white, black, white averages to mid grey.
        let src = [0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255];
        let mut dst = [0u8; 4];
        downscale_rgba(&src, 2, 2, &mut dst, 1, 1);
        assert_eq!(dst, [128, 128, 128, 255]);
    }

    #[test]
    fn downscale_keeps_solid_colour_at_odd_ratios() {
        let src = solid(640, 480, [10, 200, 30, 255]);
        let mut dst = vec![0u8; 213 * 157 * 4];
        downscale_rgba(&src, 640, 480, &mut dst, 213, 157);
        assert!(dst.chunks_exact(4).all(|p| p == [10, 200, 30, 255]));
    }

    #[test]
    fn same_image_same_hash_and_opposite_differs() {
        let a = dhash_rgba(&gradient(640, 480, false), 640, 480);
        let b = dhash_rgba(&gradient(320, 240, false), 320, 240);
        let c = dhash_rgba(&gradient(640, 480, true), 640, 480);
        assert!(hamming(a, b) <= 2, "rescaled copy should match");
        assert!(hamming(a, c) > 32, "mirrored image should differ");
    }

    #[test]
    fn alloc_roundtrip() {
        let p = alloc(1024);
        assert!(!p.is_null());
        unsafe { dealloc(p, 1024) };
    }
}
