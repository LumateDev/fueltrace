import network from "../config/anvil.json" with { type: "json" };
import { resolve } from "node:path";
export const root = resolve(import.meta.dirname, "..");
const configuredRpc = new URL(network.rpcUrl);
if (process.env.FUELTRACE_RPC_PORT)
  configuredRpc.port = process.env.FUELTRACE_RPC_PORT;
export const rpcUrl = configuredRpc.href.replace(/\/$/, "");
const rpc = new URL(rpcUrl);
if (
  rpc.protocol !== "http:" ||
  rpc.hostname !== "127.0.0.1" ||
  rpc.username ||
  rpc.password
)
  throw new Error(
    "Anvil должен находиться на локальном HTTP-адресе 127.0.0.1.",
  );
export const chainId = network.chainId;
if (!Number.isSafeInteger(chainId) || chainId < 1)
  throw new Error("Некорректный ID сети.");
export const apiPort = Number(process.env.FUELTRACE_API_PORT ?? "4174");

export const uiPort = Number(process.env.FUELTRACE_UI_PORT ?? "5173");
export const storageDirectory = resolve(
  root,
  process.env.FUELTRACE_STORAGE_DIR ?? "storage",
);
export const deploymentFile = resolve(storageDirectory, "deployment.json");
