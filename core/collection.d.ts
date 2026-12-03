import { VImageData, type VImageEither } from './image.js';
import { VFilter } from './resize.js';
export interface VSliceSize {
    width: number;
    height: number;
}
export interface VCollectionSize {
    /** The number of mimaps in this collection, or -1 to infer. */
    mips: number;
    /** The number of frames in this collection.  */
    frames: number;
    /** The number of faces in this collection.  */
    faces: number;
    /** The number of slices in this collection.  */
    slices: number;
}
/** A class for storing collections of mipmaps, frames, faces, and slices. */
export declare class VCollection {
    protected vdata: (VImageEither | undefined)[][][][];
    protected mipmapCount: number;
    protected frameCount: number;
    protected faceCount: number;
    protected sliceCount: number;
    protected width: number;
    protected height: number;
    static fromFrames(frameList: VImageEither[], options?: Partial<Omit<VCollectionSize, 'frames'>>): VCollection;
    static fromFaces(faceList: VImageEither[], options?: Partial<Omit<VCollectionSize, 'faces'>>): VCollection;
    constructor(width: number, height: number);
    constructor(options: VSliceSize & Partial<VCollectionSize>);
    /** Returns whether the given coordinates (mip, frame, face, slice) are within this collection. */
    isInBounds(x: number, y: number, z: number, w: number): boolean;
    /** Returns whether this collection has valid dimensions. */
    hasValidBounds(): boolean;
    /** Replaces the internal array with a fresh one, dereferencing all images. */
    clear(): this;
    /** Resizes this data collection. This does not resize the actual images! */
    resize(options?: Partial<VCollectionSize>): this;
    /** Sets or resets the image at the given position. */
    setImage(image: VImageEither | null, mip?: number, frame?: number, face?: number, slice?: number): void;
    /**
     * Shorthand to check if a mip of the given size exists within this collection, returning it if so.
     */
    getRawThumbMip(maxDim: number, frame?: number, face?: number, slice?: number): VImageEither | undefined;
    /**
     * Gets the specified image from the collection and decodes it if necessary.
     * If an image is decoded, it will replace the original in this collection automatically.
     * @see {@link VCollection.getRawImage()}
     */
    getImage(mip: number, frame: number, face: number, slice: number, throwIfEmpty?: true): VImageData;
    getImage(mip: number, frame: number, face: number, slice: number, throwIfEmpty: boolean): VImageData | undefined;
    /**
     * Gets the specified image from the collection without any decoding.
     * @see {@link VCollection.getImage()}
     */
    getRawImage(mip: number, frame: number, face: number, slice: number, throwIfEmpty?: true): VImageEither;
    getRawImage(mip: number, frame: number, face: number, slice: number, throwIfEmpty: boolean): VImageEither | undefined;
    getSize(mip?: number): [number, number];
    /**
     * Generates mipmaps for all frames/faces/slices.
     * @param [filter=VFilters.Default] The filter to use. Defaults to {@link VFilters.Default}
     * @param [allFromTop=true] If false, mipmaps will cascade without overwriting existing ones.
     * @returns Whether the operation succeeded.
     */
    generateMips(filter?: VFilter, allFromTop?: boolean): boolean;
    getMipmapCount(): number;
    getFrameCount(): number;
    getFaceCount(): number;
    getSliceCount(): number;
}
