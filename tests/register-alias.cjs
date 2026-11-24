const Module = require("node:module");
const path = require("node:path");

const originalResolveFilename = Module._resolveFilename;
const compiledSrcRoot = path.resolve(__dirname, "..", ".tmp-tests", "src");

Module._resolveFilename = function resolveWithAlias(request, parent, isMain, options) {
  if (typeof request === "string" && request.startsWith("@/")) {
    const mapped = path.join(compiledSrcRoot, request.slice(2));
    return originalResolveFilename.call(this, mapped, parent, isMain, options);
  }
  return originalResolveFilename.call(this, request, parent, isMain, options);
};
