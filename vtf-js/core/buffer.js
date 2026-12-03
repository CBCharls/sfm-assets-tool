import { SYSTEM_ENDIAN } from './utils.js';
const TE = new TextEncoder();
const TD = new TextDecoder();
/** Wraps DataView with utility functions and pointer offsets. */
export class DataBuffer extends Uint8Array {
    view = new DataView(this.buffer, this.byteOffset, this.byteLength);
    _internal_ptr = 0;
    little = true;
    get pointer() {
        return this._internal_ptr;
    }
    set pointer(v) {
        if (v < 0 || v > this.length)
            throw Error(`Attempted to seek outside buffer bounds! (${this._internal_ptr} to ${v})`);
        this._internal_ptr = v;
    }
    /**
     * @deprecated
     * Use the explicit static DataBuffer.new(), DataBuffer.copy() and DataBuffer.ref() methods for improved typing!
     */
    constructor(buffer, byteOffset, length) {
        super(buffer, byteOffset, length);
    }
    static new(length) {
        return new this(length);
    }
    static copy(array) {
        return new this(ArrayBuffer.isView(array) ? array : new Uint8Array(array));
    }
    static ref(array, byteOffset, length) {
        if (ArrayBuffer.isView(array)) {
            return new this(array.buffer, array.byteOffset, array.length);
        }
        return new this(array, byteOffset, length);
    }
    /** Increments the pointer by the specified number of bytes. */
    inc(length = 1) {
        const s = this._internal_ptr;
        this.pointer += length;
        return s;
    }
    /** Moves the pointer to the specified position. */
    seek(position) {
        this.pointer = position;
    }
    /** Creates a new DataBuffer within the specified bounds. */
    ref(start = 0, length = this.length - start) {
        const buf = DataBuffer.ref(this.buffer, start + this.byteOffset, length);
        buf.little = this.little;
        return buf;
    }
    /** Aligns the pointer to the nearest multiple specified, and pads a number of bytes if specified. */
    // align(multiple: number, offset?: number): void {
    // 	this._ptr = (offset ?? 0) + this._ptr + (multiple - this._ptr % multiple) % multiple;
    // }
    read_u8() {
        return this[this.pointer++];
    }
    read_u16(little = this.little) {
        return this.view.getUint16(this.inc(2), little);
    }
    read_i16(little = this.little) {
        return this.view.getInt16(this.inc(2), little);
    }
    read_u32(little = this.little) {
        return this.view.getUint32(this.inc(4), little);
    }
    read_f32(little = this.little) {
        return this.view.getFloat32(this.inc(4), little);
    }
    read_u8array(length, clone) {
        const arr = this.subarray(this.inc(length), this._internal_ptr);
        return clone ? arr.slice() : arr;
    }
    read_f32array(length, clone, little = this.little) {
        if (little === SYSTEM_ENDIAN) {
            const source = this.read_u8array(length * 4, clone);
            return new Float32Array(source.buffer, source.byteOffset, length);
        }
        else {
            const start = this.inc(length * 2);
            const arr = new Float32Array(length);
            for (let i = 0, idx = start; i < length; i++, idx += 4) {
                arr[i] = this.view.getFloat32(idx, little);
            }
            return arr;
        }
    }
    write_u8(value) {
        this[this.pointer++] = value;
    }
    write_u16(value, little = this.little) {
        this.view.setUint16(this.inc(2), value, little);
    }
    write_i16(value, little = this.little) {
        this.view.setInt16(this.inc(2), value, little);
    }
    write_u32(value, little = this.little) {
        this.view.setUint32(this.inc(4), value, little);
    }
    write_i32(value, little = this.little) {
        this.view.setInt32(this.inc(4), value, little);
    }
    write_f32(value, little = this.little) {
        this.view.setFloat32(this.inc(4), value, little);
    }
    /** Do a fast-copy and return true if possible. Otherwise, return false. */
    _try_write_le(value, little) {
        if (little !== SYSTEM_ENDIAN)
            return false;
        this.write_u8array(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
        return true;
    }
    write_u8array(value) {
        this.set(value, this.inc(value.length));
    }
    write_u16array(value, little = this.little) {
        if (!this._try_write_le(value, little)) {
            const start = this.inc(value.length * 2);
            for (let i = 0, idx = start; i < value.length; i++, idx += 2) {
                this.view.setUint16(idx, value[i], little);
            }
        }
    }
    write_u32array(value, little = this.little) {
        if (!this._try_write_le(value, little)) {
            const start = this.inc(value.length * 4);
            for (let i = 0, idx = start; i < value.length; i++, idx += 4) {
                this.view.setUint32(idx, value[i], little);
            }
        }
    }
    write_f32array(value, little = this.little) {
        if (!this._try_write_le(value, little)) {
            const start = this.inc(value.length * 4);
            for (let i = 0, idx = start; i < value.length; i++, idx += 4) {
                this.view.setFloat32(idx, value[i], little);
            }
        }
    }
    read_str(length) {
        return TD.decode(this.ref(this.inc(length), length));
    }
    write_str(str) {
        TE.encodeInto(str, this.ref(this.inc(str.length), str.length));
    }
}
//# sourceMappingURL=buffer.js.map