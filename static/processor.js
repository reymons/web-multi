import { AtomicBoolean, AtomicUint32, Condition, SharedUint32Array } from "./sync.js";

// Queues channel data pool's indexes
// Implemented as a ring buffer
class ChannelDataQueue {
    static fromStructuredClone(v) {
        const result = { ...v };
        Object.setPrototypeOf(result, ChannelDataQueue.prototype);
        result._wr = AtomicUint32.fromStructuredClone(result._wr);
        result._rd = AtomicUint32.fromStructuredClone(result._rd);
        result._stopped = AtomicBoolean.fromStructuredClone(result._stopped);
        result._buffer = SharedUint32Array.fromStructuredClone(result._buffer);
        result._emptyCond = Condition.fromStructuredClone(result._emptyCond);
        result._fullCond = Condition.fromStructuredClone(result._fullCond);
        return result;
    }

    constructor(size) {
        this._buffer = new SharedUint32Array(size);
        this._virtualSize = size + 1;
        this._wr = new AtomicUint32(0);
        this._rd = new AtomicUint32(0);
        this._stopped = new AtomicBoolean(false);
        this._emptyCond = new Condition();
        this._fullCond = new Condition();
    }

    stop() {
        this._stopped.setValue(true);
        this._fullCond.notify();
        this._emptyCond.notify();
    }

    dequeue() {
        while (this._wr.value() === this._rd.value()) {
            if (this._stopped.value()) return null;
            this._emptyCond.wait();
        }
        const rd = this._rd.value() % this._buffer.length();
        const idx = this._buffer.getAt(rd);
        this._rd.setValue((rd + 1) % this._virtualSize);
        this._fullCond.notify(1);
        return idx;
    }

    enqueue(idx) {
        while ((this._wr.value() + 1) % this._virtualSize === this._rd.value()) {
            if (this._stopped.value()) return false;
            this._fullCond.wait();
        }
        const wr = this._wr.value() % this._buffer.length();
        this._buffer.putAt(wr, idx);
        this._wr.setValue((wr + 1) % this._virtualSize);
        this._emptyCond.notify(1);
        return true;
    }
}

// Holds audio channel data
// The data can be acquired and released
class ChannelData {
    static fromStructuredClone(v, processor) {
        const result = { ...v };
        Object.setPrototypeOf(result, ChannelData.prototype);
        result._acquired = AtomicBoolean.fromStructuredClone(result._acquired);
        result._processor = processor;
        return result;
    }

    constructor(channels, processor) {
        this._channels = channels;
        this._acquired = new AtomicBoolean(false);
        this._processor = processor;
    }

    _acquire() {
        this._acquired.setValue(true);
    }

    _isAcquired() {
        return this._acquired.value();
    }

    release() {
        this._acquired.setValue(false);
        this._processor._cond.notify(1);
    }

    getChannels() {
        return this._channels;
    }
}

// AudioProcessor allows sending audio channel data between two threads using SharedArrayBuffer and Atomics
// It uses a pool of ChannelData objects and a queue of indexes that reference the pool indexes.
// The queue is needed to know what channel data objects have been written to read them next
//
// So basically:
//
// Write data:
// 1. Call writeAudioData()
// 2. Audio data is copied to the first unacquired ChannelData object
// 3. Said object gets acquired
// 4. The pool's index of the object is added to the index queue so a reader now knows what ChannelData object to read next
//
// Read data:
// 1. Get the next ChannelData index from the queue
// 2. Finds the ChannelData object by the index in the pool
// 3. Later, the user must call release() method on the object making it possible to write to the same ChannelData object again
export class AudioProcessor {
    static fromStructuredClone(v) {
        const result = { ...v };
        Object.setPrototypeOf(result, AudioProcessor.prototype);
        result._stopped = AtomicBoolean.fromStructuredClone(result._stopped);
        result._indexes = ChannelDataQueue.fromStructuredClone(result._indexes);
        result._cond = Condition.fromStructuredClone(result._cond);
        result._pool = result._pool.map((channelData) =>
            ChannelData.fromStructuredClone(channelData, result)
        );
        return result;
    }

    constructor(conf) {
        this._channelSize = conf.channelSize;
        this._channels = conf.channels;
        this._stopped = new AtomicBoolean(false);
        this._pool = new Array(4);
        this._indexes = new ChannelDataQueue(this._pool.length);
        this._cond = new Condition();

        for (let i = 0; i < this._pool.length; i++) {
            const channels = new Array(this._channels);

            for (let j = 0; j < this._channels; j++) {
                const shared = new SharedArrayBuffer(this._channelSize);
                channels[j] = new Float32Array(shared);
            }

            this._pool[i] = new ChannelData(channels, this);
        }
    }

    _acquireChannelData() {
        while (!this._stopped.value()) {
            const idx = this._pool.findIndex((chanData) => !chanData._isAcquired());
            if (idx !== -1) {
                const channelData = this._pool[idx];
                channelData._acquire();
                return { channelData, idx };
            } else {
                this._cond.wait();
            }
        }
        return null;
    }

    readChannelData() {
        const idx = this._indexes.dequeue();
        if (idx === null) return null;
        return this._pool[idx];
    }

    writeAudioData(data) {
        const result = this._acquireChannelData();
        if (!result) return false;
        const channels = result.channelData.getChannels();
        for (let i = 0; i < channels.length; i++) {
            data.copyTo(channels[i], { planeIndex: i });
        }
        return this._indexes.enqueue(result.idx);
    }

    stop() {
        this._indexes.stop();
        this._stopped.setValue(true);
        this._cond.notify();
    }
}
