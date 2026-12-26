import { createServer } from "node:http";
import { STUB_PORT, createStubHandler } from "./partnerStub.ts";

const handler = createStubHandler();

createServer((req, res) => {
  handler(req, res, () => {
    res.statusCode = 404;
    res.end();
  });
}).listen(STUB_PORT, "127.0.0.1");
