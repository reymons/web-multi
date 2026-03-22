import Fastify from "fastify";
import FastifyStatic from "@fastify/static";

const fastify = Fastify({ logger: true });

fastify.register(FastifyStatic, {
    prefix: "/_static",
    root: __dirname + "/static",
    setHeaders: (res) => {
        res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
        res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
    },
});

fastify.get("/", (_, reply) => reply.sendFile("index.html"));

fastify.listen(
    {
        host: "0.0.0.0",
        port: 7474,
    },
    (err) => {
        if (err) throw err;
    }
);
