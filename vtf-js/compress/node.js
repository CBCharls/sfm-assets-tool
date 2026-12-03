/* eslint-disable @typescript-eslint/no-explicit-any */
import * as zlib from 'node:zlib';
export const HAS_ZSTD = 'zstdCompress' in zlib;
import { setCompressionMethod } from '../../core/utils.js';
import { VCompressionMethods } from '../../core/enums.js';
function wrap(m) {
    return (data, arg) => {
        return new Promise((resolve, reject) => {
            m(data, arg, (error, result) => {
                if (error)
                    reject(error);
                else
                    resolve(new Uint8Array(result.buffer));
            });
        });
    };
}
const inflateNode = wrap(zlib.inflate);
const deflateNode = wrap(zlib.deflate);
const zstdDecompressNode = wrap(zlib.zstdDecompress);
const zstdCompressNode = wrap(zlib.zstdCompress);
function compressNode(data, method, level) {
    switch (method) {
        case VCompressionMethods.Deflate:
            return deflateNode(data, { level: level });
        case VCompressionMethods.ZSTD:
            if (HAS_ZSTD)
                return zstdCompressNode(data, {
                    params: { [zlib.constants.ZSTD_c_compressionLevel]: level },
                });
            throw Error('vtf-js: Your Node environment does not support ZSTD compression!');
    }
}
async function decompressNode(data, method, level) {
    switch (method) {
        case VCompressionMethods.Deflate:
            return inflateNode(data, {});
        case VCompressionMethods.ZSTD:
            if (HAS_ZSTD)
                return zstdDecompressNode(data, {});
            throw Error('vtf-js: Your Node environment does not support ZSTD decompression!');
    }
}
setCompressionMethod(compressNode, decompressNode);
//# sourceMappingURL=node.js.map