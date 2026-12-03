import { VFormats, VFlags } from '../core/enums.js';
import { getCodec, registerCodec } from '../core/image.js';
import { decompressImage } from './dxt-decompress.js';
import { ceil4 } from '../core/utils.js';
const ERROR_NOT_SUPPORTED = Error('vtf-js: DXT compression is unsupported by the default backend!');
const BLOCK_8 = (width, height) => {
    return ceil4(width) * ceil4(height) * 0.5;
};
const BLOCK_16 = (width, height) => {
    return ceil4(width) * ceil4(height);
};
// https://www.khronos.org/opengl/wiki/S3_Texture_Compression
registerCodec(VFormats.DXT1, {
    alpha: VFlags.None,
    length: BLOCK_8,
    encode(image) {
        throw ERROR_NOT_SUPPORTED;
    },
    decode(image) {
        return decompressImage(image, 1 /* DxtFlags.DXT1 */ | 256 /* DxtFlags.OneBitAlpha */);
    },
});
registerCodec(VFormats.DXT1_ONEBITALPHA, {
    ...getCodec(VFormats.DXT1),
    alpha: VFlags.OneBitAlpha,
});
registerCodec(VFormats.DXT3, {
    alpha: VFlags.EightBitAlpha,
    length: BLOCK_16,
    encode(image) {
        throw ERROR_NOT_SUPPORTED;
    },
    decode(image) {
        return decompressImage(image, 2 /* DxtFlags.DXT3 */);
    },
});
registerCodec(VFormats.DXT5, {
    alpha: VFlags.EightBitAlpha,
    length: BLOCK_16,
    encode(image) {
        throw ERROR_NOT_SUPPORTED;
    },
    decode(image) {
        return decompressImage(image, 4 /* DxtFlags.DXT5 */);
    },
});
//# sourceMappingURL=dxt.js.map