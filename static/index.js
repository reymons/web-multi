import { AudioProcessor } from "./processor.js";

const processor = new AudioProcessor({ channelSize: 256, channels: 2 });
const worker = new Worker("/_static/worker-proxy.js", { type: "module" });

worker.postMessage({ type: "configure", data: { processor } });

setTimeout(() => {
    for (let i = 0; i < 10; i++) {
        const data = new AudioData({
            sampleRate: 48000,
            format: "f32-planar",
            timestamp: 0,
            numberOfChannels: 2,
            numberOfFrames: 64,
            data: new Float32Array(64 * 2).fill(i, 0, 64).fill(i + 1, 64),
        });
        worker.postMessage({ data }, [data]);
    }
    console.log("main: written");
}, 1000);
