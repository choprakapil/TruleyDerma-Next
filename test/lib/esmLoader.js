import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const workspaceRoot = "/Users/apple/Downloads/trulyderma-cms/";

function resolveExtension(filePath) {
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return filePath;
  if (fs.existsSync(filePath + ".js")) return filePath + ".js";
  if (fs.existsSync(filePath + ".jsx")) return filePath + ".jsx";
  if (fs.existsSync(path.join(filePath, "index.js"))) return path.join(filePath, "index.js");
  return filePath;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/server") {
    return nextResolve("next/server.js", context);
  }
  if (specifier === "next/headers") {
    return nextResolve(pathToFileURL(path.join(workspaceRoot, "test/lib/mockHeaders.js")).href, context);
  }

  if (specifier.startsWith("@/")) {
    const target = resolveExtension(path.join(workspaceRoot, specifier.slice(2)));
    return nextResolve(pathToFileURL(target).href, context);
  }

  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    const target = resolveExtension(path.resolve(parentDir, specifier));
    return nextResolve(pathToFileURL(target).href, context);
  }

  return nextResolve(specifier, context);
}
