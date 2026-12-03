import { VFormats, getEnumKey } from './enums.js';
import { VImageScaler } from './resize.js';
import { clamp } from './utils.js';
/** Does the current environment support sec-float16array? */
export const HAS_FLOAT16 = typeof Float16Array !== 'undefined';
/** Returns whether the given array contains float values. */
export function isArrayFloat(arr) {
    return (arr instanceof Float32Array ||
        arr instanceof Float64Array ||
        (HAS_FLOAT16 && arr instanceof Float16Array));
}
/** Returns the maximum value for the given array. (ex. `255` for a Uint8Array, `1.0` for a Float32Array) */
export function getPixelArrayMax(arr) {
    if (isArrayFloat(arr))
        return 1;
    return 2 ** (arr.BYTES_PER_ELEMENT * 8) - 1;
}
/** All currently-registered image codecs. */
export const VCodecs = {};
/** Register an image encoder/decoder for the specified format. */
export function registerCodec(format, codec) {
    VCodecs[format] = codec;
}
export function getCodec(format, strict = true) {
    const codec = VCodecs[format];
    if (!codec && strict)
        throw Error(`getCodec: Could not get codec for format ${getEnumKey(VFormats, format) ?? 'UNKNOWN'} (id=${format})!`);
    return codec;
}
/** Decoded RGBA image data. */
export class VImageData {
    isEncoded = false;
    width;
    height;
    data;
    constructor(data, width, height) {
        this.data = data;
        this.width = width;
        this.height = height;
    }
    /**
     * Creates a blank image of the given datatype and size.
     */
    static blank(width, height, dtype) {
        return new VImageData(new dtype(width * height * 4), width, height);
    }
    /** Creates a copy of this image. */
    copy() {
        return new VImageData(this.data.slice(), this.width, this.height);
    }
    /**
     * Returns a converted copy of this image with the specified data format.
     * @param type
     * @param [do_clamp=true] If true, clamps between 0 and the array's pixel-white value. Defaults to true.
     * @param [do_round=false] If true, rounds values when converting to integer data. Defaults to false.
     * @example const converted: VImageData<Float32Array> = image.convert(Float32Array);
     */
    convert(type, do_clamp = true, do_round = false) {
        if (this.data instanceof type)
            return this.copy();
        const out = new type(this.data.length);
        const is_input_int = !isArrayFloat(this.data);
        const is_output_int = !isArrayFloat(out);
        const input_max = is_input_int ? 2 ** (this.data.BYTES_PER_ELEMENT * 8) - 1 : 1;
        const output_max = is_output_int ? 2 ** (out.BYTES_PER_ELEMENT * 8) - 1 : 1;
        const add_factor = do_round && is_output_int ? 0.5 : 0;
        const mult_factor = output_max / input_max;
        if (do_clamp) {
            for (let i = 0; i < this.data.length; i++)
                out[i] = clamp(this.data[i] * mult_factor + add_factor, 0, output_max);
        }
        else {
            for (let i = 0; i < this.data.length; i++)
                out[i] = this.data[i] * mult_factor + add_factor;
        }
        return new VImageData(out, this.width, this.height);
    }
    /** Returns a converted copy of this image if the given format does not match, and returns itself otherwise. See {@link convert} */
    coerce(type, do_clamp, do_round) {
        if (this.data instanceof type)
            return this;
        return this.convert(type, do_clamp, do_round);
    }
    /** Encodes this image into the specified format and validates the length of the resulting data. */
    encode(format) {
        const codec = getCodec(format);
        const length = codec.length(this.width, this.height);
        const out = codec.encode(this);
        if (out.data.length !== length)
            throw Error(`VImageData.encode: Encoded ${getEnumKey(VFormats, format)} image failed length validation! (expected ${length} but got ${out.data.length})`);
        return out;
    }
    /** Dummy function - returns self. */
    decode() {
        return this;
    }
    /**
     * Returns a resampled copy of this image with the given dimensions.
     * ### If you are batch-resizing images, create and reuse a VImageScaler for better performance!
     */
    resize(width, height, options = {}) {
        const scaler = new VImageScaler(this.width, this.height, width, height, options.filter);
        const out = VImageData.blank(width, height, this.getDataConstructor());
        return scaler.resize(this, out);
    }
    /** Retrieves the constructor of this image's data with a type-safe wrapper. */
    getDataConstructor() {
        return this.data.constructor;
    }
    getIdx(x, y) {
        return (y * this.width + x) * 4;
    }
}
/** Format-encoded image data. */
export class VEncodedImageData {
    isEncoded = true;
    width;
    height;
    format;
    data;
    constructor(data, width, height, format) {
        this.data = data;
        this.width = width;
        this.height = height;
        this.format = format;
    }
    /** Decodes this image into RGBA pixel data. */
    decode() {
        const length = this.width * this.height * 4;
        const out = getCodec(this.format).decode(this);
        if (out.data.length !== length)
            throw Error(`VEncodedImageData.decode: Decoded ${getEnumKey(VFormats, this.format)} image failed length validation! (expected ${length} but got ${out.data.length})`);
        return out;
    }
    /** If necessary, decodes and encodes this image into the desired format. Otherwise, returns self. */
    encode(format) {
        if (format === this.format)
            return this;
        return this.decode().encode(format);
    }
}
//# sourceMappingURL=image.js.map