import { spawn, type ChildProcess } from "node:child_process";
import { prepareContracts } from "./contracts";

await prepareContracts();
let api: ChildProcess | undefined;
let ui: ChildProcess | undefined;
let closing = false;
function close(code = 0) {
  if (closing) return;
  closing = true;
  process.exitCode = code;
  if (api?.connected) api.send("shutdown");
  else api?.kill();
  ui?.kill();
  const fallback = setTimeout(() => api?.kill(), 2000);
  fallback.unref();
}
function watch(child: ChildProcess) {
  child.once("error", (error) => {
    console.error(error);
    close(1);
  });
  child.once("exit", (code) => close(code ?? 0));
}
process.once("SIGINT", () => close());
process.once("SIGTERM", () => close());
api = spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
  stdio: ["inherit", "inherit", "inherit", "ipc"],
  windowsHide: true,
});
watch(api);
ui = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"],
  { stdio: "inherit", windowsHide: true },
);
watch(ui);
