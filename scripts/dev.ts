import { spawn, type ChildProcess } from "node:child_process";
import { prepareContracts } from "./contracts";
await prepareContracts();
const children: ChildProcess[] = [];
const stopped = new Set<ChildProcess>();
let api: ChildProcess | undefined;
let ui: ChildProcess | undefined;
let closing = false;
let exitCode = 0;
let fallback: ReturnType<typeof setTimeout> | undefined;
function finish() {
  if (closing && children.every((child) => stopped.has(child))) {
    clearTimeout(fallback);
    process.exit(exitCode);
  }
}
function close(code = 0) {
  if (closing) return;
  closing = true;
  exitCode = code;
  if (api?.connected)
    api.send("shutdown", (error) => {
      if (error) api?.kill();
    });
  else api?.kill();
  ui?.kill();
  fallback = setTimeout(() => {
    children.forEach((child) => child.kill());
    process.exit(1);
  }, 15000);
  fallback.unref();
  finish();
}
function watch(child: ChildProcess) {
  children.push(child);
  child.once("error", (error) => {
    console.error(error);
    stopped.add(child);
    close(1);
    finish();
  });
  child.once("exit", (code) => {
    stopped.add(child);
    if (!closing) close(code ?? 1);
    finish();
  });
}
process.once("SIGINT", () => close());
process.once("SIGTERM", () => close());
process.once("disconnect", () => close());
process.on("message", (message) => {
  if (message === "shutdown") close();
});
api = spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
  stdio: ["inherit", "inherit", "inherit", "ipc"],
  windowsHide: true,
});
watch(api);
ui = spawn(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "--host",
    "127.0.0.1",
    ...(process.env.FUELTRACE_ALLOW_PARALLEL_UI === "1"
      ? ["--bypass-lock"]
      : []),
  ],
  { stdio: "inherit", windowsHide: true },
);
watch(ui);
