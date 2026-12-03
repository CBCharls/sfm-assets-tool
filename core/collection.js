import { VImageData } from './image.js';
import { VFilters, VImageScaler } from './resize.js';
import { getMipSize, getThumbMip } from './utils.js';
/** A class for storing collections of mipmaps, frames, faces, and slices. */
export class VCollection {
    vdata = [];
    mipmapCount = 1;
    frameCount = 1;
    faceCount = 1;
    sliceCount = 1;
    width = 0;
    height = 0;
    static fromFrames(frameList, options) {
        if (!frameList.length)
            throw Error('VDataCollection.fromFrames: Requires at least one item in the provided array!');
        const width = frameList[0].width, height = frameList[0].height;
        const col = new VCollection({ width, height, frames: frameList.length, ...options });
        for (let i = 0; i < frameList.length; i++)
            col.setImage(frameList[i], 0, i);
        return col;
    }
    static fromFaces(faceList, options) {
        if (!faceList.length)
            throw Error('VDataCollection.fromFaces: Requires at least one item in the provided array!');
        const width = faceList[0].width, height = faceList[0].height;
        const col = new VCollection({ width, height, faces: faceList.length, ...options });
        for (let i = 0; i < faceList.length; i++)
            col.setImage(faceList[i], 0, 0, i);
        return col;
    }
    constructor(options, height) {
        if (typeof options === 'object') {
            this.width = options.width;
            this.height = options.height;
            this.resize(options);
        }
        else {
            this.width = options;
            this.height = height;
        }
        if (typeof this.width !== 'number' ||
            typeof this.height !== 'number' ||
            this.width <= 0 ||
            this.height <= 0) {
            throw Error('VDataCollection: Invalid constructor! Expected (<w>, <h>) or ({ width: <w>, height: <h>, ... })!');
        }
    }
    /** Returns whether the given coordinates (mip, frame, face, slice) are within this collection. */
    isInBounds(x, y, z, w) {
        if (x < 0 || y < 0 || z < 0 || w < 0)
            return false;
        return (x < this.mipmapCount && y < this.frameCount && z < this.faceCount && w < this.sliceCount);
    }
    /** Returns whether this collection has valid dimensions. */
    hasValidBounds() {
        return !!(this.mipmapCount &&
            this.frameCount &&
            this.faceCount &&
            this.sliceCount &&
            this.width &&
            this.height);
    }
    /** Replaces the internal array with a fresh one, dereferencing all images. */
    clear() {
        this.vdata = [];
        this.resize();
        return this;
    }
    /** Resizes this data collection. This does not resize the actual images! */
    resize(options) {
        if (options) {
            if (options.mips)
                this.mipmapCount = options.mips;
            if (options.frames)
                this.frameCount = options.frames;
            if (options.faces)
                this.faceCount = options.faces;
            if (options.slices)
                this.sliceCount = options.slices;
        }
        // TODO: ADD A BETTER WAY OF AUTO-SETTING MIP LEVELS!!!
        if (this.mipmapCount === -1) {
            this.mipmapCount = Math.max(1, getThumbMip(this.width, this.height, 1) + 1);
        }
        this.vdata.length = this.mipmapCount;
        for (let x = 0; x < this.mipmapCount; x++) {
            (this.vdata[x] ??= new Array(this.frameCount)).length = this.frameCount;
            for (let y = 0; y < this.frameCount; y++) {
                (this.vdata[x][y] ??= new Array(this.faceCount)).length = this.faceCount;
                for (let z = 0; z < this.faceCount; z++) {
                    (this.vdata[x][y][z] ??= new Array(this.sliceCount)).length = this.sliceCount;
                }
            }
        }
        return this;
    }
    /** Sets or resets the image at the given position. */
    setImage(image, mip = 0, frame = 0, face = 0, slice = 0) {
        if (!this.isInBounds(mip, frame, face, slice))
            throw Error(`setImage: Attempted to set image out-of-bounds!`);
        if (image) {
            const [w_exp, h_exp] = getMipSize(mip, this.width, this.height);
            if (image.width !== w_exp || image.height !== h_exp)
                throw Error(`setImage: Expected image to be ${w_exp}x${h_exp} for mipmap ${mip}, but got ${image.width}x${image.height} instead!`);
        }
        else {
            if (image !== undefined)
                throw Error(`setImage: Expected VImageData, VEncodedImageData, or null!`);
        }
        this.vdata[mip][frame][face][slice] = image ?? undefined;
    }
    /**
     * Shorthand to check if a mip of the given size exists within this collection, returning it if so.
     */
    getRawThumbMip(maxDim, frame = 0, face = 0, slice = 0) {
        const mip = getThumbMip(this.width, this.height, maxDim);
        if (mip >= this.mipmapCount)
            return;
        return this.getRawImage(mip, frame, face, slice);
    }
    getImage(mip, frame, face, slice, throwIfEmpty = true) {
        let image = this.getRawImage(mip, frame, face, slice, throwIfEmpty);
        if (image && image.isEncoded)
            image = this.vdata[mip][frame][face][slice] = image.decode();
        return image;
    }
    getRawImage(mip, frame, face, slice, throwIfEmpty = true) {
        if (!this.isInBounds(mip, frame, face, slice))
            throw Error(`VCollection.getRawImage: Attempted to get image out-of-bounds!`);
        const image = this.vdata[mip][frame][face][slice];
        if (throwIfEmpty && !image)
            throw Error(`VCollection.getRawImage: Image at (mip=${mip}, frame=${frame}, face=${face}, slice=${slice}) does not exist in collection!`);
        return image;
    }
    getSize(mip = 0) {
        if (mip === 0)
            return [this.width, this.height];
        return getMipSize(mip, this.width, this.height);
    }
    /**
     * Generates mipmaps for all frames/faces/slices.
     * @param [filter=VFilters.Default] The filter to use. Defaults to {@link VFilters.Default}
     * @param [allFromTop=true] If false, mipmaps will cascade without overwriting existing ones.
     * @returns Whether the operation succeeded.
     */
    generateMips(filter = VFilters.Default, allFromTop = true) {
        if (!this.hasValidBounds())
            return false;
        const sharedCoeffCache = {};
        const scalerCache = {};
        const getScaler = (from, to) => {
            const key = from[0] + ',' + from[1] + ',' + to[0] + ',' + to[1];
            return key in scalerCache
                ? scalerCache[key]
                : (scalerCache[key] = new VImageScaler(...from, ...to, filter, sharedCoeffCache));
        };
        for (let y = 0; y < this.frameCount; y++) {
            for (let z = 0; z < this.faceCount; z++) {
                for (let w = 0; w < this.sliceCount; w++) {
                    // Only decode if absolutely necessary.
                    // If all mips are in place, this won't happen.
                    let lastMip = this.getRawImage(0, y, z, w);
                    for (let x = 1; x < this.mipmapCount; x++) {
                        let curMip = this.vdata[x][y][z][w];
                        // If this mipmap doesn't already exist, fill it in.
                        if (!curMip || allFromTop) {
                            lastMip = lastMip.decode();
                            const curMipDims = getMipSize(x, this.width, this.height);
                            const scaler = getScaler([lastMip.width, lastMip.height], curMipDims);
                            curMip = VImageData.blank(...curMipDims, lastMip.getDataConstructor());
                            scaler.resize(lastMip, curMip);
                            this.setImage(curMip, x, y, z, w);
                        }
                        // Continue!
                        lastMip = curMip;
                    }
                }
            }
        }
        return true;
    }
    getMipmapCount() {
        return this.mipmapCount;
    }
    getFrameCount() {
        return this.frameCount;
    }
    getFaceCount() {
        return this.faceCount;
    }
    getSliceCount() {
        return this.sliceCount;
    }
}
//# sourceMappingURL=collection.js.map