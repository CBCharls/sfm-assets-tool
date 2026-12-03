/** Wraps DataView with utility functions and pointer offsets. */
export declare class DataBuffer<T extends ArrayBufferLike = ArrayBufferLike> extends Uint8Array<T> {
    view: DataView;
    protected _internal_ptr: number;
    protected little: boolean;
    get pointer(): number;
    set pointer(v: number);
    /**
     * @deprecated
     * Use the explicit static DataBuffer.new(), DataBuffer.copy() and DataBuffer.ref() methods for improved typing!
     */
    protected constructor(buffer: number | ArrayLike<number> | ArrayBufferLike, byteOffset?: number, length?: number);
    static new(length: number): DataBuffer<ArrayBuffer>;
    static copy(array: Uint8Array | Uint8ClampedArray | ArrayBufferLike): DataBuffer<ArrayBuffer>;
    /**
     * If `array` is an ArrayBuffer:
     * - byteOffset defaults to 0
     * - length defaults to entire ArrayBuffer starting at byteOffset.
     *
     * If `array` is a TypedArray:
     * - byteOffset is relative to the array's byteOffset
     * - length defaults to the array's length from byteOffset.
     */
    static ref<V extends ArrayBufferLike>(array: V | Uint8Array<V> | Uint8ClampedArray<V>): DataBuffer<V>;
    static ref<V extends ArrayBufferLike>(buffer: V, byteOffset: number, length?: number): DataBuffer<V>;
    /** Increments the pointer by the specified number of bytes. */
    inc(length?: number): number;
    /** Moves the pointer to the specified position. */
    seek(position: number): void;
    /** Creates a new DataBuffer within the specified bounds. */
    ref(start?: number, length?: number): DataBuffer<T>;
    /** Aligns the pointer to the nearest multiple specified, and pads a number of bytes if specified. */
    read_u8(): number;
    read_u16(little?: boolean): number;
    read_i16(little?: boolean): number;
    read_u32(little?: boolean): number;
    read_f32(little?: boolean): number;
    read_u8array<C extends boolean>(length: number, clone: C): Uint8Array<C extends true ? ArrayBuffer : T>;
    read_f32array<C extends boolean>(length: number, clone: C, litte?: boolean): Float32Array<C extends true ? ArrayBuffer : T>;
    write_u8(value: number): void;
    write_u16(value: number, little?: boolean): void;
    write_i16(value: number, little?: boolean): void;
    write_u32(value: number, little?: boolean): void;
    write_i32(value: number, little?: boolean): void;
    write_f32(value: number, little?: boolean): void;
    /** Do a fast-copy and return true if possible. Otherwise, return false. */
    protected _try_write_le(value: ArrayBufferView, little: boolean): boolean;
    write_u8array(value: Uint8Array): void;
    write_u16array(value: Uint16Array, little?: boolean): void;
    write_u32array(value: Uint32Array, little?: boolean): void;
    write_f32array(value: Float32Array, little?: boolean): void;
    read_str(length: number): string;
    write_str(str: string): void;
}
