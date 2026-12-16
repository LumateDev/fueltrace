import { spawn, type ChildProcess } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";
import {
  FuelTraceRegistry__factory,
  ParticipantRegistry__factory,
} from "../generated";
import { chainId, deploymentFile, rpcUrl } from "../config";
import { metadata } from "../../shared/metadata";
import { storage, type NetworkBackup } from "../data/storage";
import { foundryTool } from "../../scripts/contracts";
import {
  connectContracts,
  createProvider,
  readHead,
  type ChainContext,
  type Deployment,
} from "./client";

export class ChainRuntime {
  private node: ChildProcess | null = null;
  private provider: ReturnType<typeof createProvider> | null = null;
  private context: ChainContext | null = null;
  private tail: Promise<unknown> = Promise.resolve();
  get chain(): ChainContext {
    if (!this.context) throw new Error("Локальная сеть ещё запускается.");
    return this.context;
  }
  async start(): Promise<boolean> {
    let running = false;
    try {
      const response = await fetch(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}',
        signal: AbortSignal.timeout(600),
      });
      running = response.ok;
    } catch {
      /* Start our own node when it is absent. */
    }
    if (!running) {
      this.node = spawn(
        foundryTool("anvil"),
        [
          "--host",
          "127.0.0.1",
          "--port",
          new URL(rpcUrl).port,
          "--chain-id",
          String(chainId),
          "--hardfork",
          "cancun",
          "--quiet",
          "--preserve-historical-states",
        ],
        { windowsHide: true, stdio: "ignore" },
      );
      let launchError: Error | undefined;
      this.node.once("error", (error) => {
        launchError = error;
      });
      for (let attempt = 0; attempt < 60; attempt++) {
        if (launchError)
          throw new Error(
            "Не найден Anvil. Установите Foundry или положите исполняемые файлы в .tools/foundry.",
          );
        try {
          const response = await fetch(rpcUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}',
            signal: AbortSignal.timeout(500),
          });
          if (response.ok) break;
        } catch {
          /* Still starting. */
        }
        if (attempt === 59) throw new Error("Anvil не запустился.");
        await pause(100);
      }
    }
    const provider = createProvider();
    this.provider = provider;
    const [network, client, accounts]: unknown[] = await Promise.all([
      provider.send("eth_chainId", []),
      provider.send("web3_clientVersion", []),
      provider.send("eth_accounts", []),
    ]);
    assert.ok(
      typeof network === "string" && BigInt(network) === BigInt(chainId),
      "ID локальной сети не совпадает.",
    );
    assert.ok(
      typeof client === "string" && /^anvil\//i.test(client),
      "Узел не принадлежит Anvil.",
    );
    assert.ok(
      Array.isArray(accounts) &&
        accounts.every((item) => typeof item === "string"),
      "Нет учебных аккаунтов.",
    );
    for (const entry of [
      metadata.administrator,
      ...metadata.participants,
      ...metadata.hoses,
    ])
      assert.equal(
        accounts[entry.accountIndex]?.toLowerCase(),
        entry.signer,
        "Учебные аккаунты отличаются от исходного набора.",
      );
    const saved = storage.getNetwork();
    if (!running && saved) {
      assert.equal(
        saved.deployment.chainId,
        chainId,
        "Сохранённая сеть имеет другой ID.",
      );
      await provider.send("anvil_loadState", [saved.state]);
      this.context = connectContracts(provider, {
        ...saved.deployment,
        rpcUrl,
      });
      await readHead(this.context);
      await this.writeDeployment(this.context.deployment);
      return false;
    }
    try {
      const deployment: Deployment =
        saved?.deployment ??
        JSON.parse(
          (await readFile(deploymentFile, "utf8")).replace(/^\uFEFF/, ""),
        );
      const context = connectContracts(provider, deployment);
      await readHead(context);
      assert.equal(
        (await context.participants.admin()).toLowerCase(),
        metadata.administrator.signer,
      );
      this.context = context;
      return false;
    } catch {
      this.context = await this.deploy(provider);
      return true;
    }
  }
  private async writeDeployment(deployment: Deployment) {
    await mkdir(dirname(deploymentFile), { recursive: true });
    await writeFile(deploymentFile, JSON.stringify(deployment, null, 2) + "\n");
  }
  private async deploy(
    provider: ReturnType<typeof createProvider>,
  ): Promise<ChainContext> {
    const signer = await provider.getSigner(metadata.administrator.signer);
    const participants = await new ParticipantRegistry__factory(
      signer,
    ).deploy();
    await participants.waitForDeployment();
    const transaction = participants.deploymentTransaction();
    assert.ok(transaction);
    const receipt = await transaction.wait();
    assert.ok(receipt?.status === 1);
    const trace = await new FuelTraceRegistry__factory(signer).deploy(
      await participants.getAddress(),
    );
    await trace.waitForDeployment();
    const deployment: Deployment = {
      rpcUrl,
      chainId,
      deploymentBlock: receipt.blockNumber,
      participantRegistry: await participants.getAddress(),
      fuelTraceRegistry: await trace.getAddress(),
    };
    await this.writeDeployment(deployment);
    const context = connectContracts(provider, deployment);
    await readHead(context);
    return context;
  }
  async backup(): Promise<NetworkBackup> {
    const state: unknown = await this.chain.provider.send("anvil_dumpState", [
      true,
    ]);
    assert.ok(
      typeof state === "string" && state.startsWith("0x"),
      "Не удалось сохранить состояние Anvil.",
    );
    return { state, deployment: this.chain.deployment };
  }
  async checkpoint() {
    storage.saveNetwork(await this.backup());
  }
  async reset() {
    await readHead(this.chain);
    await this.chain.provider.send("anvil_reset", []);
    this.context = await this.deploy(this.chain.provider);
  }
  mutate<T>(action: () => Promise<T>): Promise<T> {
    const result = this.tail.then(async () => {
      try {
        return await action();
      } finally {
        await this.checkpoint();
      }
    });
    this.tail = result.catch(() => undefined);
    return result;
  }
  async close() {
    await this.tail;
    try {
      if (this.context) await this.checkpoint();
    } finally {
      this.provider?.destroy();
      const node = this.node;
      if (node && node.exitCode === null && !node.killed) {
        const exited = new Promise<void>((resolve) =>
          node.once("exit", () => resolve()),
        );
        node.kill();
        await Promise.race([exited, pause(2000)]);
      }
    }
  }
}
