import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { resolve } from "node:path";

export function foundryTool(name: "forge" | "anvil" | "cast"): string {
  const local = resolve(
    ".tools/foundry",
    name + (process.platform === "win32" ? ".exe" : ""),
  );
  return existsSync(local) ? local : name;
}
export async function run(executable: string, args: string[]): Promise<void> {
  await new Promise<void>((success, failure) => {
    const child = spawn(executable, args, {
      stdio: "inherit",
      windowsHide: true,
    });
    child.once("error", failure);
    child.once("exit", (code) =>
      code === 0
        ? success()
        : failure(new Error(`${executable} завершился с кодом ${code}.`)),
    );
  });
}
export async function prepareContracts(): Promise<void> {
  await run(foundryTool("forge"), ["build"]);
  await run(process.execPath, [
    "node_modules/typechain/dist/cli/cli.js",
    "--target",
    "ethers-v6",
    "--out-dir",
    "server/generated",
    "out/ParticipantRegistry.sol/ParticipantRegistry.json",
    "out/FuelTraceRegistry.sol/FuelTraceRegistry.json",
  ]);
}
if (process.argv[1]?.replaceAll("\\", "/").endsWith("/scripts/contracts.ts")) {
  if (process.argv[2] === "test") {
    await run(foundryTool("forge"), ["fmt", "--check"]);
    await run(foundryTool("forge"), ["test"]);
  } else await prepareContracts();
}
