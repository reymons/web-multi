import { AudioProcessor } from "./processor.js";

const typeHandler = {
    configure: onConfigure,
};

self.onmessage = (e) => {
    const handler = typeHandler[e.data.type];
    handler?.(e.data.data);
};

self.onerror = console.error;

let processor;

function onConfigure(data) {
    processor = AudioProcessor.fromStructuredClone(data.processor);
    let i = 0;
    while (true) {
        const channelData = processor.readChannelData();
        if (!channelData) break;
        i += 1;
        channelData.release();
    }
    console.log("worker-reader: stopped reading");
}
