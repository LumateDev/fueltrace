import { FetchRequest, JsonRpcProvider, getAddress } from "ethers";
import {
  FuelTraceRegistry__factory,
  ParticipantRegistry__factory,
} from "../generated";
import type { FuelTraceRegistry, ParticipantRegistry } from "../generated";
import { chainId, rpcUrl } from "../config";

export interface Deployment {
  rpcUrl: string;
  chainId: number;
  deploymentBlock: number;
  participantRegistry: string;
  fuelTraceRegistry: string;
}
export interface ChainContext {
  provider: JsonRpcProvider;
  trace: FuelTraceRegistry;
  participants: ParticipantRegistry;
  deployment: Deployment;
}
export function createProvider() {
  const request = new FetchRequest(rpcUrl);
  request.timeout = 4000;
  const getUrl = request.getUrlFunc;
  request.getUrlFunc = async (target, signal) => {
    const response = await getUrl(target, signal);
    if (response.statusCode >= 300 && response.statusCode < 400)
      throw new Error("RPC перенаправил запрос.");
    return response;
  };
  return new JsonRpcProvider(request, chainId, { cacheTimeout: -1 });
}
export function connectContracts(
  provider: JsonRpcProvider,
  deployment: Deployment,
): ChainContext {
  if (
    deployment.rpcUrl !== rpcUrl ||
    deployment.chainId !== chainId ||
    !Number.isSafeInteger(deployment.deploymentBlock) ||
    deployment.deploymentBlock < 0
  ) {
    throw new Error("Некорректная конфигурация локального развёртывания.");
  }
  return {
    provider,
    deployment,
    participants: ParticipantRegistry__factory.connect(
      getAddress(deployment.participantRegistry),
      provider,
    ),
    trace: FuelTraceRegistry__factory.connect(
      getAddress(deployment.fuelTraceRegistry),
      provider,
    ),
  };
}
export async function readHead(chain: ChainContext) {
  const [id, client]: unknown[] = await Promise.all([
    chain.provider.send("eth_chainId", []),
    chain.provider.send("web3_clientVersion", []),
  ]);
  if (typeof id !== "string" || BigInt(id) !== BigInt(chainId))
    throw new Error("ID локальной сети не совпадает.");
  if (typeof client !== "string" || !/^anvil\//i.test(client))
    throw new Error("RPC не принадлежит Anvil.");
  const block = await chain.provider.getBlock("latest");
  if (!block || block.number < chain.deployment.deploymentBlock)
    throw new Error("Контракты не развёрнуты в текущей сети.");
  const [participantCode, traceCode] = await Promise.all([
    chain.provider.getCode(chain.participants.target, block.number),
    chain.provider.getCode(chain.trace.target, block.number),
  ]);
  if (participantCode === "0x" || traceCode === "0x")
    throw new Error("По указанным адресам нет контрактов.");
  if (
    (await chain.trace.participantRegistry({ blockTag: block.number })) !==
    chain.participants.target
  )
    throw new Error("Связь реестров не совпадает.");
  return block;
}
