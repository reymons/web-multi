export class AtomicUint32 {
    static fromStructuredClone(value) {
        const result = { ...value };
        Object.setPrototypeOf(result, AtomicUint32.prototype);
        return result;
    }

    constructor(number) {
        const shared = new SharedArrayBuffer(4);
        this._buffer = new Uint32Array(shared);
        this._buffer[0] = number;
    }

    value() {
        return Atomics.load(this._buffer, 0);
    }

    setValue(n) {
        return Atomics.store(this._buffer, 0, n);
    }
}

export class AtomicInt32 {
    static fromStructuredClone(value) {
        const result = { ...value };
        Object.setPrototypeOf(result, AtomicInt32.prototype);
        return result;
    }

    constructor(number) {
        const shared = new SharedArrayBuffer(4);
        this._buffer = new Int32Array(shared);
        this._buffer[0] = number;
    }

    value() {
        return Atomics.load(this._buffer, 0);
    }

    setValue(n) {
        return Atomics.store(this._buffer, 0, n);
    }
}

export class AtomicBoolean {
    static fromStructuredClone(value) {
        const result = { ...value };
        Object.setPrototypeOf(result, AtomicBoolean.prototype);
        return result;
    }

    constructor(flag) {
        if (typeof flag !== "boolean") {
            throw new Error("Flag must be a boolean");
        }
        const shared = new SharedArrayBuffer(1);
        this._buffer = new Uint8Array(shared);
        this._buffer[0] = Number(flag);
    }

    value() {
        return Atomics.load(this._buffer, 0) === 1;
    }

    setValue(flag) {
        if (typeof flag !== "boolean") {
            throw new Error("Flag must be a boolean");
        }
        return Atomics.store(this._buffer, 0, Number(flag)) === 1;
    }
}

export class SharedUint32Array {
    static fromStructuredClone(value) {
        const result = { ...value };
        Object.setPrototypeOf(result, SharedUint32Array.prototype);
        result._buffer = value._buffer.map((n) => AtomicUint32.fromStructuredClone(n));
        return result;
    }

    constructor(size) {
        this._buffer = new Array(size);
        for (let i = 0; i < size; i++) {
            this._buffer[i] = new AtomicUint32(0);
        }
    }

    putAt(idx, num) {
        this._buffer[idx].setValue(num);
    }

    getAt(idx) {
        return this._buffer[idx].value();
    }

    length() {
        return this._buffer.length;
    }
}

export class Condition {
    static fromStructuredClone(value) {
        const result = { ...value };
        Object.setPrototypeOf(result, Condition.prototype);
        result._cond = AtomicInt32.fromStructuredClone(result._cond);
        return result;
    }

    constructor() {
        this._cond = new AtomicInt32(1);
    }

    wait() {
        Atomics.wait(this._cond._buffer, 0, 1);
    }

    notify(count) {
        Atomics.notify(this._cond._buffer, 0, count);
    }
}
