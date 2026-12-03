import { type VImageEither } from './image.js';
import { VFileHeader, VtfDecodeOptions } from '../vtf.js';
import { DataBuffer } from './buffer.js';
/** A collection of common resource header tags as BE 24-bit integers. */
export declare const VHeaderTags: {
    readonly TAG_LEGACY_BODY: 3145728;
    readonly TAG_LEGACY_THUMB: 65536;
    readonly TAG_CRC: 4411971;
    readonly TAG_KVD: 4740676;
    readonly TAG_LOD: 5001028;
    readonly TAG_SHEET: 1048576;
    readonly TAG_TS0: 5526576;
    readonly TAG_AXC: 4282435;
    readonly TAG_HOTSPOT: 2818048;
};
/** Implements a resource header. This serves as a container to provide to {@link VResourceStatic} when decoding. */
export declare class VHeader {
    readonly tag: number;
    readonly flags: number;
    readonly start: number;
    constructor(tag: number, flags: number, start: number);
    /** Returns true if the `0x2` flag is unset. */
    hasData(): boolean;
}
export type Awaitable<T> = T | Promise<T>;
export type ValueOf<T> = T[keyof T];
/** Defines a resource decoder. */
export interface VResourceStatic {
    /** If true, this resource should be considered a "legacy" resource with no predefined length. Defaults to false. */
    readonly isLegacy?: boolean;
    /** Decodes this resource from its raw data. */
    decode(header: VHeader, view: DataBuffer | undefined, info: VFileHeader, options: VtfDecodeOptions): Awaitable<VResource>;
}
/** Defines a generic resource entry. All resources are required to implement this interface! */
export interface VResource {
    /** The tag of this resource. Accessed by `Vtf` to encode the resource header. */
    readonly tag: number;
    /** The flags of this resource. Accessed by `Vtf` to encode the resource header. */
    flags: number;
    /** Encode the body of this resource into an ArrayBuffer. */
    encode(info: VFileHeader): Awaitable<ArrayBufferLike | undefined>;
}
/** Implements a generic resource entry. This can be subclassed to quickly implement {@link VResource}. */
export declare class VBaseResource implements VResource {
    readonly tag: number;
    flags: number;
    raw?: DataBuffer | undefined;
    static readonly isLegacy: boolean;
    constructor(tag: number, flags: number, raw?: DataBuffer | undefined);
    static decode(header: VHeader, view: DataBuffer | undefined, info: VFileHeader, options: VtfDecodeOptions): Awaitable<VBaseResource>;
    encode(info: VFileHeader): Awaitable<ArrayBufferLike | undefined>;
}
/**
 * A resource which has not yet been decoded. See {@link VEncodedResource.decode()}.
 */
export declare class VEncodedResource extends VBaseResource {
    protected readonly header: VHeader;
    protected readonly view: DataBuffer | undefined;
    protected readonly info: VFileHeader;
    protected readonly options: VtfDecodeOptions;
    constructor(header: VHeader, view: DataBuffer | undefined, info: VFileHeader, options: VtfDecodeOptions);
    isKnown(): boolean;
    decode(): Awaitable<VResource>;
}
/** The low-res image data resource. */
export declare class VThumbResource extends VBaseResource {
    static readonly isLegacy = true;
    image: VImageEither;
    constructor(flags: number, image?: VImageEither);
    static decode(header: VHeader, view: DataBuffer | undefined, info: VFileHeader, options: VtfDecodeOptions): VThumbResource;
    hasImage(): boolean;
    encode(info: VFileHeader): ArrayBuffer;
}
export interface SheetFrame {
    coords: Float32Array[];
    duration: number;
}
export interface SheetSequence {
    id: number;
    clamp: boolean;
    duration: number;
    frames: SheetFrame[];
}
export declare class VSheetResource extends VBaseResource {
    version: number;
    sequences: SheetSequence[];
    constructor(flags: number, version: number, sequences: SheetSequence[]);
    static decode(header: VHeader, view: DataBuffer, info: VFileHeader): VSheetResource;
    encode(info: VFileHeader): ArrayBufferLike;
}
export declare class VExtendedSettingsResource extends VBaseResource {
    textureFlags: number;
    constructor(flags: number, textureFlags: number);
    static decode(header: VHeader, view?: DataBuffer): VExtendedSettingsResource;
    encode(): ArrayBuffer;
}
export declare class VLodControlResource extends VBaseResource {
    resolutionClampX: number;
    resolutionClampY: number;
    x360_resolutionClampX: number;
    x360_resolutionClampY: number;
    constructor(flags: number, resolutionClampX: number, resolutionClampY: number, x360_resolutionClampX: number, x360_resolutionClampY: number);
    static decode(header: VHeader, view?: DataBuffer): VLodControlResource;
    encode(): ArrayBuffer;
}
/** Defines flags which can be used to modify the behavior of Hotspot regions. */
export declare const HotSpotRectFlags: {
    readonly AllowRotation: 1;
    readonly AllowReflection: 2;
    readonly AltGroup: 4;
    readonly TileX: 8;
    readonly TileY: 16;
};
/** Defines a Hotspot rect in pixel space. */
export declare class HotspotRect {
    flags: number;
    min_x: number;
    min_y: number;
    max_x: number;
    max_y: number;
    constructor(flags: number, min_x: number, min_y: number, max_x: number, max_y: number);
    get width(): number;
    get height(): number;
    canRotate(): boolean;
    canReflect(): boolean;
    isAltGroup(): boolean;
    canTileX(): boolean;
    canTileY(): boolean;
}
/**
 * The Hotspot data resource.
 * See {@link https://wiki.stratasource.org/modding/formats/vtf-hotspot-resource this page} for more information.
 */
export declare class VHotspotResource extends VBaseResource {
    version: number;
    editorFlags: number;
    rects: HotspotRect[];
    constructor(flags: number, version: number, editorFlags: number, rects: HotspotRect[]);
    static decode(header: VHeader, view: DataBuffer): VHotspotResource;
    encode(): ArrayBufferLike;
}
export type VResourceMapped = VResourceTypeMap[keyof VResourceTypeMap];
export interface VResourceTypeMap {
    [VHeaderTags.TAG_SHEET]: typeof VSheetResource;
    [VHeaderTags.TAG_TS0]: typeof VExtendedSettingsResource;
    [VHeaderTags.TAG_LOD]: typeof VLodControlResource;
    [VHeaderTags.TAG_HOTSPOT]: typeof VHotspotResource;
}
/**
 * A map of header tags and their corresponding decoders.
 * Using {@link registerResourceType} to register new tags is recommended!
 */
export declare const VResourceTypes: Record<number, VResourceStatic>;
/** Registers a resource to be used when the specified tag is encountered. */
export declare function registerResourceType<T extends keyof VResourceTypeMap>(resource: VResourceTypeMap[T], tag: T): void;
/**
 * @deprecated
 * Resource not defined in typings!
 *
 * ## Add this resource by re-declaring `VResourceTypeMap` to get intellisense!
 *
 * @example
 * ```ts
 * declare module "vtf-js/resources" {
 *     interface VResourceTypeMap {
 *         [VHeaderTags.TAG_KVD]: typeof CustomKeyValuesResource;
 *     }
 * }
 * ```
 */
export declare function registerResourceType(resource: VResourceStatic, tag: number): void;
/** Gets the resource associated with the given tag, or {@link VBaseResource} if none is associated. */
export declare function getResourceByType(tag: number): VResourceStatic;
