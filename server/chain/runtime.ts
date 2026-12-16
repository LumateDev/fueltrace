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
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "eth_chainId",
          params: [],
        }),
        signal: AbortSignal.timeout(600),
      });
      running = response.ok;
    } catch {
      /* Start our isolated local node when it is absent. */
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
        ],
        { windowsHide: true, stdio: "ignore" },
      );
      let launchError: Error | undefined;
      this.node.on("error", (error) => {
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
          /* Node is still starting. */
        }
        if (attempt === 59) throw new Error("Anvil не запустился.");
        await pause(100);
      }
    }
    const provider = createProvider();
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
    try {
      const deployment: Deployment = JSON.parse(
        (await readFile(deploymentFile, "utf8")).replace(/^\uFEFF/, ""),
      );
      const chain = connectContracts(provider, deployment);
      await readHead(chain);
      assert.equal(
        (await chain.participants.admin()).toLowerCase(),
        metadata.administrator.signer,
      );
      this.context = chain;
      return false;
    } catch {
      this.context = await this.deploy(provider);
      return true;
    }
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
    await mkdir(dirname(deploymentFile), { recursive: true });
    await writeFile(deploymentFile, JSON.stringify(deployment, null, 2) + "\n");
    const context = connectContracts(provider, deployment);
    await readHead(context);
    return context;
  }
  async reset() {
    await readHead(this.chain);
    await this.chain.provider.send("anvil_reset", []);
    this.context = await this.deploy(this.chain.provider);
  }
  mutate<T>(action: () => Promise<T>): Promise<T> {
    const result = this.tail.then(action);
    this.tail = result.catch(() => undefined);
    return result;
  }
  close() {
    this.context?.provider.destroy();
    this.node?.kill();
  }
}
