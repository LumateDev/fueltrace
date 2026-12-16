import network from "../config/anvil.json" with { type: "json" };
import { resolve } from "node:path";
export const root = resolve(import.meta.dirname, "..");
export const rpcUrl = network.rpcUrl;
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
export const deploymentFile = resolve(root, "deployments/local.json");
