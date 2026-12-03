import { VFormats, VFlags } from './enums.js';
import { type VFilter } from './resize.js';
/** An array of decoded RGBA pixels. */
export type VPixelArray<T extends ArrayBufferLike = ArrayBufferLike> = Uint8Array<T> | Uint16Array<T> | Uint32Array<T> | Float32Array<T> | Float64Array<T> | Float16Array<T>;
/** Represents an encoded OR decoded image. */
export type VImageEither<D extends VPixelArray = VPixelArray> = VImageData<D> | VEncodedImageData;
/** A generic constructor for VPixelArray types. */
export interface VPixelArrayConstructor<T extends VPixelArray = VPixelArray<ArrayBuffer>> {
    readonly BYTES_PER_ELEMENT: number;
    new (): T;
    new (length: number): T;
    new (array: ArrayLike<number> | Iterable<number>): T;
    new <B extends ArrayBufferLike>(buffer: B, byteOffset?: number, length?: number): T & VPixelArray<B>;
}
/** An object that defines an image encoder/decoder for a given format. */
export interface VCodec {
    alpha: (typeof VFlags)['None' | 'OneBitAlpha' | 'EightBitAlpha'];
    length(width: number, height: number): number;
    encode(data: VImageData): VEncodedImageData;
    decode(data: VEncodedImageData): VImageData;
}
/** Does the current environment support sec-float16array? */
export declare const HAS_FLOAT16: boolean;
/** Returns whether the given array contains float values. */
export declare function isArrayFloat(arr: VPixelArray): arr is Float32Array | Float64Array | Float16Array;
/** Returns the maximum value for the given array. (ex. `255` for a Uint8Array, `1.0` for a Float32Array) */
export declare function getPixelArrayMax(arr: VPixelArray): number;
/** All currently-registered image codecs. */
export declare const VCodecs: Partial<Record<VFormats, VCodec>>;
/** Register an image encoder/decoder for the specified format. */
export declare function registerCodec(format: VFormats, codec: VCodec): void;
export declare function getCodec(format: VFormats, strict?: true): VCodec;
export declare function getCodec(format: VFormats, strict: boolean): VCodec | undefined;
/** Decoded RGBA image data. */
export declare class VImageData<D extends VPixelArray = VPixelArray> {
    readonly isEncoded: false;
    width: number;
    height: number;
    data: D;
    constructor(data: D, width: number, height: number);
    /**
     * Creates a blank image of the given datatype and size.
     */
    static blank<T extends VPixelArray = VPixelArray>(width: number, height: number, dtype: VPixelArrayConstructor<T>): VImageData<T>;
    /** Creates a copy of this image. */
    copy(): VImageData<D>;
    /**
     * Returns a converted copy of this image with the specified data format.
     * @param type
     * @param [do_clamp=true] If true, clamps between 0 and the array's pixel-white value. Defaults to true.
     * @param [do_round=false] If true, rounds values when converting to integer data. Defaults to false.
     * @example const converted: VImageData<Float32Array> = image.convert(Float32Array);
     */
    convert<T extends VPixelArray = VPixelArray>(type: VPixelArrayConstructor<T>, do_clamp?: boolean, do_round?: boolean): VImageData<T>;
    /** Returns a converted copy of this image if the given format does not match, and returns itself otherwise. See {@link convert} */
    coerce<T extends VPixelArray = VPixelArray>(type: VPixelArrayConstructor<T>, do_clamp?: boolean, do_round?: boolean): VImageData<T>;
    /** Encodes this image into the specified format and validates the length of the resulting data. */
    encode(format: VFormats): VEncodedImageData;
    /** Dummy function - returns self. */
    decode(): this;
    /**
     * Returns a resampled copy of this image with the given dimensions.
     * ### If you are batch-resizing images, create and reuse a VImageScaler for better performance!
     */
    resize(width: number, height: number, options?: Partial<{
        filter: VFilter;
    }>): VImageData<D>;
    /** Retrieves the constructor of this image's data with a type-safe wrapper. */
    getDataConstructor(): VPixelArrayConstructor<D>;
    getIdx(x: number, y: number): number;
}
/** Format-encoded image data. */
export declare class VEncodedImageData {
    readonly isEncoded: true;
    width: number;
    height: number;
    format: VFormats;
    data: Uint8Array;
    constructor(data: Uint8Array, width: number, height: number, format: VFormats);
    /** Decodes this image into RGBA pixel data. */
    decode(): VImageData;
    /** If necessary, decodes and encodes this image into the desired format. Otherwise, returns self. */
    encode(format: VFormats): VEncodedImageData;
}
