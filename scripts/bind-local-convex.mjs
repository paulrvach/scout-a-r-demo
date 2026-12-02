import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { basename } from "node:path";

// Convex 1.51 leaves its local backend on all interfaces by default.
const { spawn } = childProcess;
childProcess.spawn = function (command, args, options) {
  if (
    /^convex-local-backend(?:\.exe)?$/.test(basename(command)) &&
    Array.isArray(args) &&
    args.includes("--site-proxy-port") &&
    !args.includes("--interface")
  ) {
    return spawn(command, ["--interface", "127.0.0.1", ...args], options);
  }
  return spawn.apply(this, arguments);
};
syncBuiltinESMExports();
