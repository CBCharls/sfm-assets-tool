import { VImageData, VPixelArray } from './image.js';
declare function filter_vtex_nice(x: number): number;
declare function filter_spp_nice(x: number): number;
/**
 * Built-in filters for image rescaling.
 * @see {@link VFilter}
 */
export declare const VFilters: {
    /** Default filter, used by {@link VImageScaler} if not explicitly specified. Alias to {@link VFilters.CatRom} */
    readonly Default: Readonly<VFilter>;
    /** Point filtering - Always picks the nearest pixel when resampling. */
    readonly Point: {
        readonly radius: 0;
        readonly kernel: () => number;
    };
    /** Triangle/bilinear filtering - Blends the four pixels surrounding a given point. */
    readonly Triangle: {
        readonly radius: 1;
        readonly kernel: (x: number) => number;
    };
    /** Box filtering - Evenly blends in the four closest pixels. */
    readonly Box: {
        readonly radius: 1;
        readonly kernel: (x: number) => 0 | 1;
    };
    /** Mitchell–Netravali bicubic filtering. */
    readonly Mitchell: {
        readonly radius: 2;
        readonly kernel: (x: number) => number;
    };
    /** Catmull-Rom bicubic filtering. */
    readonly CatRom: Readonly<VFilter>;
    /** Lanczos-3 filtering. */
    readonly Lanczos3: {
        readonly radius: 3;
        readonly kernel: (x: number) => number;
    };
    /** Valve NICE filtering. Equivalent to Lanczos-3, but with a sharpening factor added to match VTEX output. */
    readonly NICE: {
        readonly radius: 3;
        readonly kernel: typeof filter_vtex_nice;
    };
    /** Modified Valve NICE filtering. Equivalent to Lanczos-3, but with a less-intense sharpening factor added to match sourcepp output. */
    readonly NICER: {
        readonly radius: 3;
        readonly kernel: typeof filter_spp_nice;
    };
};
/** Defines a filter that can be used to rescale images. */
export interface VFilter {
    kernel: (distance: number) => number;
    radius: number;
}
interface CoeffsLine {
    start: number;
    coeffs: Float32Array;
}
export declare class VImageScaler {
    readonly src_width: number;
    readonly src_height: number;
    readonly dest_width: number;
    readonly dest_height: number;
    readonly filter: VFilter;
    protected coeffs_w: CoeffsLine[];
    protected coeffs_h: CoeffsLine[];
    constructor(src_width: number, src_height: number, dest_width: number, dest_height: number, filter?: VFilter, coeff_cache?: Record<string, Float32Array>);
    protected calc_coeffs(size1: number, size2: number, filter: VFilter, cache: Record<string, Float32Array>): CoeffsLine[];
    /**
     * Resizes the provided source image and copies it into the provided destination image.
     * This method assumes a linear color space.
     */
    resize<T extends VPixelArray>(src: VImageData<T>, dst: VImageData<T>): VImageData<T>;
}
export {};
