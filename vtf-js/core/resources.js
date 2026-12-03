import { VEncodedImageData, getCodec } from './image.js';
import { getFaceCount, getMipSize, compress, decompress } from './utils.js';
import { NO_DATA, VFormats } from './enums.js';
import { VCollection } from './collection.js';
import { DataBuffer } from './buffer.js';
// #region Headers
/** A collection of common resource header tags as BE 24-bit integers. */
export const VHeaderTags = {
    TAG_LEGACY_BODY: 0x30_00_00,
    TAG_LEGACY_THUMB: 0x01_00_00,
    TAG_CRC: 0x43_52_43,
    TAG_KVD: 0x48_56_44,
    TAG_LOD: 0x4c_4f_44,
    TAG_SHEET: 0x10_00_00,
    TAG_TS0: 0x54_54_30,
    TAG_AXC: 0x41_58_43,
    TAG_HOTSPOT: 0x2b_00_00, // +\0\0
};
/** Implements a resource header. This serves as a container to provide to {@link VResourceStatic} when decoding. */
export class VHeader {
    tag;
    flags;
    start;
    constructor(tag, flags, start) {
        this.tag = tag;
        this.flags = flags;
        this.start = start;
    }
    /** Returns true if the `0x2` flag is unset. */
    hasData() {
        return !(this.flags & NO_DATA);
    }
}
/** Implements a generic resource entry. This can be subclassed to quickly implement {@link VResource}. */
export class VBaseResource {
    tag;
    flags;
    raw;
    static isLegacy = false;
    constructor(tag, flags, raw) {
        this.tag = tag;
        this.flags = flags;
        this.raw = raw;
    }
    static decode(header, view, info, options) {
        return new VBaseResource(header.tag, header.flags, view);
    }
    encode(info) {
        return this.raw?.buffer;
    }
}
/**
 * A resource which has not yet been decoded. See {@link VEncodedResource.decode()}.
 */
export class VEncodedResource extends VBaseResource {
    header;
    view;
    info;
    options;
    constructor(header, view, info, options) {
        super(header.tag, header.flags, view);
        this.header = header;
        this.view = view;
        this.info = info;
        this.options = options;
    }
    isKnown() {
        return this.tag in VResourceTypes;
    }
    decode() {
        return getResourceByType(this.tag).decode(this.header, this.view, this.info, this.options);
    }
}
/** @internal The hi-res image data resource. This is managed internally! */
export class VBodyResource extends VBaseResource {
    images;
    static isLegacy = true;
    constructor(flags, images) {
        super(VHeaderTags.TAG_LEGACY_BODY, flags);
        this.images = images;
    }
    static async decode(header, view, info, options) {
        const face_count = getFaceCount(info);
        const codec = getCodec(info.format);
        const collection = new VCollection({
            width: info.width,
            height: info.height,
            mips: info.mipmaps,
            frames: info.frames,
            faces: face_count,
            slices: info.slices,
        });
        for (let x = info.mipmaps - 1; x >= 0; x--) {
            // Vtfs store mipmaps smallest-to-largest
            for (let y = 0; y < info.frames; y++) {
                for (let z = 0; z < face_count; z++) {
                    const [width, height] = getMipSize(x, info.width, info.height);
                    const uncompressed_length = codec.length(width, height);
                    // AXC compression works on every mip/frame/face, but joins all slices together
                    let subview;
                    if (info.compression_level !== 0) {
                        const compressed_length = info.compressed_lengths[x][y][z];
                        const slice_data = view.read_u8array(compressed_length, false);
                        subview = DataBuffer.ref(await decompress(slice_data, info.compression_method, info.compression_level));
                    }
                    else {
                        const collated_length = uncompressed_length * info.slices;
                        subview = view.ref(view.inc(collated_length), collated_length);
                    }
                    for (let w = 0; w < info.slices; w++) {
                        const data = subview.read_u8array(uncompressed_length, !options.noClone);
                        const image = new VEncodedImageData(data, width, height, info.format);
                        collection.setImage(image, x, y, z, w);
                    }
                }
            }
        }
        return new VBodyResource(header.flags, collection);
    }
    async encode(info) {
        const face_count = getFaceCount(info);
        const codec = getCodec(info.format);
        const packed_slices = [];
        let packed_length = 0;
        const cl_mipmaps = (info.compressed_lengths = new Array(info.mipmaps));
        for (let x = info.mipmaps - 1; x >= 0; x--) {
            // mipmaps
            const cl_frames = (cl_mipmaps[x] = new Array(info.frames));
            for (let y = 0; y < info.frames; y++) {
                // frames
                const cl_faces = (cl_frames[y] = new Array(face_count));
                for (let z = 0; z < face_count; z++) {
                    // faces
                    const [width, height] = getMipSize(x, info.width, info.height);
                    const uncompressed_length = codec.length(width, height);
                    const subview = DataBuffer.new(uncompressed_length * info.slices);
                    for (let w = 0; w < info.slices; w++) {
                        // slices
                        const slice = this.images.getRawImage(x, y, z, w);
                        // If slice is encoded, .encode() will no-op if the format matches. Otherwise, it is re-encoded.
                        // If slice isn't encoded, it will be encoded into the desired format.
                        const sliceData = slice.encode(info.format).data;
                        subview.write_u8array(sliceData);
                    }
                    // Compress
                    let data = subview;
                    if (info.compression_level !== 0) {
                        data = await compress(data, info.compression_method, info.compression_level);
                    }
                    cl_faces[z] = data.length;
                    packed_slices.push(data);
                    packed_length += data.length;
                }
            }
        }
        const view = DataBuffer.new(packed_length);
        for (let i = 0; i < packed_slices.length; i++) {
            view.write_u8array(packed_slices[i]);
        }
        return view.buffer;
    }
}
/** The low-res image data resource. */
export class VThumbResource extends VBaseResource {
    static isLegacy = true;
    image;
    constructor(flags, image) {
        super(VHeaderTags.TAG_LEGACY_THUMB, flags);
        this.image = image ?? new VEncodedImageData(new Uint8Array(0), 0, 0, VFormats.DXT1);
        this.flags = (flags ^ (flags & NO_DATA)) | (this.hasImage() ? 0 : NO_DATA);
    }
    static decode(header, view, info, options) {
        const codec = getCodec(info.thumb_format);
        if (!view) {
            if (info.thumb_width === 0 || info.thumb_height === 0)
                return new VThumbResource(header.flags);
            throw Error('VThumbnailResource: Attempted to decode non-empty thumbnail without any data!');
        }
        const data = view.read_u8array(codec.length(info.thumb_width, info.thumb_height), !options.noClone);
        const image = new VEncodedImageData(data, info.thumb_width, info.thumb_height, info.thumb_format);
        return new VThumbResource(header.flags, image);
    }
    hasImage() {
        return this.image.width !== 0 && this.image.height !== 0;
    }
    encode(info) {
        if (!this.hasImage())
            return new ArrayBuffer(0);
        return this.image.encode(info.thumb_format).data.buffer;
    }
}
export class VSheetResource extends VBaseResource {
    version;
    sequences;
    constructor(flags, version, sequences) {
        super(VHeaderTags.TAG_SHEET, flags);
        this.version = version;
        this.sequences = sequences;
    }
    static decode(header, view, info) {
        const version = view.read_u32();
        if (version < 0 || version > 1)
            throw Error(`VSheetResource: Invalid sheet resource version! (${version})`);
        const coordsPerFrame = version === 1 ? 4 : 1;
        const sequenceCount = view.read_u32();
        const sequences = new Array(sequenceCount);
        for (let i = 0; i < sequenceCount; i++) {
            const id = view.read_u32();
            const clamp = !!view.read_u32();
            const frameCount = view.read_u32();
            const duration = view.read_f32();
            const frames = new Array(frameCount);
            for (let j = 0; j < frameCount; j++) {
                const duration = view.read_f32();
                const coords = new Array(coordsPerFrame);
                for (let k = 0; k < coordsPerFrame; k++) {
                    coords[k] = view.read_f32array(4, true);
                }
                frames[j] = { duration, coords };
            }
            sequences[i] = { id, clamp, duration, frames };
        }
        return new VSheetResource(header.flags, version, sequences);
    }
    encode(info) {
        const coordsPerFrame = this.version === 1 ? 4 : 1;
        let buffer_length = 4;
        for (let i = 0; i < this.sequences.length; i++) {
            buffer_length += 16 + this.sequences[i].frames.length * (4 + 16 * coordsPerFrame);
        }
        const view = DataBuffer.new(buffer_length);
        view.write_u32(this.version);
        for (let i = 0; i < this.sequences.length; i++) {
            const sequence = this.sequences[i];
            view.write_u32(sequence.id);
            view.write_u32(sequence.clamp ? 0xff : 0x00);
            view.write_u32(sequence.frames.length);
            view.write_f32(sequence.duration);
            for (let j = 0; j < sequence.frames.length; j++) {
                const frame = sequence.frames[j];
                view.write_f32(frame.duration);
                if (coordsPerFrame !== frame.coords.length)
                    throw Error(`VSheetResource: Expected ${coordsPerFrame} coordinate sets, but got ${frame.coords.length}!`);
                for (let k = 0; k < coordsPerFrame; k++) {
                    if (frame.coords[k].length !== 4)
                        throw Error('VSheetResource: SheetFrame coords must be of length 4!');
                    view.write_f32array(frame.coords[k]);
                }
            }
        }
        return view.buffer;
    }
}
export class VExtendedSettingsResource extends VBaseResource {
    textureFlags;
    constructor(flags, textureFlags) {
        super(VHeaderTags.TAG_TS0, flags);
        this.textureFlags = textureFlags;
    }
    static decode(header, view) {
        if (!view)
            return new VExtendedSettingsResource(0, 0);
        return new VExtendedSettingsResource(header.flags, view.read_u32());
    }
    encode() {
        const view = new DataView(new ArrayBuffer(4));
        view.setUint32(0, this.textureFlags, true);
        return view.buffer;
    }
}
export class VLodControlResource extends VBaseResource {
    resolutionClampX;
    resolutionClampY;
    x360_resolutionClampX;
    x360_resolutionClampY;
    constructor(flags, resolutionClampX, resolutionClampY, x360_resolutionClampX, x360_resolutionClampY) {
        super(VHeaderTags.TAG_LOD, flags);
        this.resolutionClampX = resolutionClampX;
        this.resolutionClampY = resolutionClampY;
        this.x360_resolutionClampX = x360_resolutionClampX;
        this.x360_resolutionClampY = x360_resolutionClampY;
    }
    static decode(header, view) {
        if (!view)
            throw Error(`VLodControlResource.decode: No body data present for resource!`);
        return new VLodControlResource(header.flags, view[0], view[1], view[2], view[3]);
    }
    encode() {
        const arr = new Uint8Array(4);
        arr[0] = this.resolutionClampX;
        arr[1] = this.resolutionClampY;
        arr[2] = this.x360_resolutionClampX;
        arr[3] = this.x360_resolutionClampY;
        return arr.buffer;
    }
}
/** Defines flags which can be used to modify the behavior of Hotspot regions. */
export const HotSpotRectFlags = {
    AllowRotation: 0x1,
    AllowReflection: 0x2,
    AltGroup: 0x4,
    TileX: 0x8,
    TileY: 0x10,
};
/** Defines a Hotspot rect in pixel space. */
export class HotspotRect {
    flags;
    min_x;
    min_y;
    max_x;
    max_y;
    constructor(flags, min_x, min_y, max_x, max_y) {
        this.flags = flags;
        this.min_x = min_x;
        this.min_y = min_y;
        this.max_x = max_x;
        this.max_y = max_y;
    }
    get width() {
        return this.max_x - this.min_x;
    }
    get height() {
        return this.max_y - this.min_y;
    }
    canRotate() {
        return !!(this.flags & HotSpotRectFlags.AllowRotation);
    }
    canReflect() {
        return !!(this.flags & HotSpotRectFlags.AllowReflection);
    }
    isAltGroup() {
        return !!(this.flags & HotSpotRectFlags.AltGroup);
    }
    canTileX() {
        return !!(this.flags & HotSpotRectFlags.TileX);
    }
    canTileY() {
        return !!(this.flags & HotSpotRectFlags.TileY);
    }
}
/**
 * The Hotspot data resource.
 * See {@link https://wiki.stratasource.org/modding/formats/vtf-hotspot-resource this page} for more information.
 */
export class VHotspotResource extends VBaseResource {
    version;
    editorFlags;
    rects;
    constructor(flags, version, editorFlags, rects) {
        super(VHeaderTags.TAG_HOTSPOT, flags);
        this.version = version;
        this.editorFlags = editorFlags;
        this.rects = rects;
    }
    static decode(header, view) {
        if (!header.hasData())
            return new VHotspotResource(header.flags, 0, 0, []);
        const version = view.read_u8();
        if (version !== 0x1)
            throw Error(`VSheetResource.decode: Invalid version! (Expected 1, got ${version})`);
        const flags = view.read_u8();
        const rectCount = view.read_u16();
        const rects = Array(rectCount);
        for (let i = 0; i < rectCount; i++) {
            rects[i] = new HotspotRect(view.read_u8(), view.read_u16(), view.read_u16(), view.read_u16(), view.read_u16());
        }
        return new VHotspotResource(header.flags, version, flags, rects);
    }
    encode() {
        if (this.version !== 0x1)
            throw Error(`VHotspotResource.encode: Invalid version! (Expected 1, got ${this.version})`);
        const length = 4 + this.rects.length * 9;
        const view = DataBuffer.new(length);
        view.write_u8(this.version);
        view.write_u8(this.editorFlags);
        view.write_u16(this.rects.length);
        for (let i = 0; i < this.rects.length; i++) {
            const rect = this.rects[i];
            view.write_u8(rect.flags);
            view.write_u16(rect.min_x);
            view.write_u16(rect.min_y);
            view.write_u16(rect.max_x);
            view.write_u16(rect.max_y);
        }
        return view.buffer;
    }
}
/**
 * A map of header tags and their corresponding decoders.
 * Using {@link registerResourceType} to register new tags is recommended!
 */
export const VResourceTypes = {
    [VHeaderTags.TAG_SHEET]: VSheetResource,
    [VHeaderTags.TAG_TS0]: VExtendedSettingsResource,
    [VHeaderTags.TAG_LOD]: VLodControlResource,
    [VHeaderTags.TAG_HOTSPOT]: VHotspotResource,
};
export function registerResourceType(resource, tag) {
    VResourceTypes[tag] = resource;
}
/** Gets the resource associated with the given tag, or {@link VBaseResource} if none is associated. */
export function getResourceByType(tag) {
    return VResourceTypes[tag] ?? VBaseResource;
}
//# sourceMappingURL=resources.js.map