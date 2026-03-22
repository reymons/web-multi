import { AudioProcessor } from "./processor.js";

const worker = new Worker("/_static/worker-reader.js", { type: "module" });

self.onerror = console.error;

let processor = null;

self.onmessage = (e) => {
    if (e.data.type === "configure") {
        processor = AudioProcessor.fromStructuredClone(e.data.data.processor);
        worker.postMessage({ type: "configure", data: { processor } });
        return;
    }

    console.log("audio data received");
    if (!processor.writeAudioData(e.data.data)) {
        console.log("worker-proxy: stopped writing");
        return;
    }
    console.log("audio data written");
};
