import { VEncodedImageData, VImageData } from '../core/image.js';
export declare function decompressBlock(block: Uint8Array, flags: number, out_rgba: Uint8Array): void;
export declare function decompressImage(image: VEncodedImageData, flags: number): VImageData<Uint8Array<ArrayBuffer>>;
