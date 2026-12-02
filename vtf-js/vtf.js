import { VCompressionMethods, VFormats } from './core/enums.js';
import { VEncodedResource, VThumbResource } from './core/resources.js';
import { getCodec } from './core/image.js';
import encode from './core/encode.js';
import decode from './core/decode.js';
/**
 * A decoded Vtf.
 * ```ts
 * const vtf = await Vtf.decode(myBuffer);
 * const image = vtf.data.getImage(0, 0, 0, 0);
 * ```
 */
export class Vtf {
    body;
    thumb;
    version;
    format;
    flags;
    meta;
    reflectivity;
    first_frame;
    bump_scale;
    compression_level;
    compression_method;
    constructor(data, options) {
        this.body = data;
        this.version = options?.version ?? 4;
        this.format = options?.format ?? VFormats.RGBA8888;
        this.flags = options?.flags ?? 0x0;
        this.meta = options?.meta ?? [];
        this.thumb = options?.thumb;
        this.reflectivity = options?.reflectivity ?? new Float32Array(3);
        this.first_frame = options?.first_frame ?? 0;
        this.bump_scale = options?.bump_scale ?? 1.0;
        this.compression_level = options?.compression_level ?? 0;
        this.compression_method = options?.compression_method ?? VCompressionMethods.Deflate;
    }
    async getResource(tag) {
        const idx = this.meta.findIndex((x) => x.tag === tag);
        if (idx === -1)
            return;
        let resource = this.meta[idx];
        if (resource instanceof VEncodedResource)
            resource = this.meta[idx] = await resource.decode();
        return resource;
    }
    /** Sets this Vtf's reflectivity from the smallest mipmap. If no mipmap exists, no action is taken and `false` is returned. */
    computeReflectivity(frame = 0, face = 0, slice = 0) {
        const thumb = this.body.getRawThumbMip(1, frame, face, slice);
        if (!thumb)
            return false;
        this.reflectivity = thumb.decode().coerce(Float32Array).data.slice(0, 3);
        return true;
    }
    /** Sets this Vtf's thumbnail from the matching mipmap. If no mipmap exists, no action is taken and `false` is returned. */
    computeThumb(frame = 0, face = 0, slice = 0) {
        const thumb = this.body.getRawThumbMip(16, frame, face, slice);
        if (!thumb)
            return false;
        this.thumb = new VThumbResource(0x0, thumb);
        return true;
    }
    /** Encodes this Vtf object into an ArrayBuffer. */
    encode() {
        return encode.call(this);
    }
    static decode(data, options) {
        return decode.call(this, data, options);
    }
}
/** A decoded Vtf header. Returned by `Vtf.decode(...)` when `header_only` is `true`. */
export class VFileHeader {
    version;
    width;
    height;
    flags;
    frames;
    first_frame;
    reflectivity;
    bump_scale;
    format;
    mipmaps;
    thumb_format;
    thumb_width;
    thumb_height;
    slices;
    compression_method;
    compression_level;
    compressed_lengths;
    /** Creates a new VFileHeader from the provided Vtf object. Used internally when encoding. */
    static fromVtf(vtf) {
        const header = new VFileHeader();
        header.version = vtf.version;
        [header.width, header.height] = vtf.body.getSize();
        header.flags = vtf.flags;
        header.flags |= getCodec(vtf.format, false)?.alpha ?? 0;
        header.frames = vtf.body.getFrameCount();
        header.first_frame = vtf.first_frame;
        header.reflectivity = vtf.reflectivity;
        header.bump_scale = vtf.bump_scale;
        header.format = vtf.format;
        header.mipmaps = vtf.body.getMipmapCount();
        header.thumb_format = VFormats.DXT1;
        if (vtf.thumb) {
            header.thumb_width = vtf.thumb.image.width;
            header.thumb_height = vtf.thumb.image.height;
        }
        else {
            header.thumb_width = 0x0;
            header.thumb_height = 0x0;
        }
        header.slices = vtf.body.getSliceCount();
        header.compression_method = vtf.compression_method;
        header.compression_level = vtf.compression_level;
        return header;
    }
}
//# sourceMappingURL=vtf.js.map
