import { prepareContracts } from "./contracts";
await prepareContracts();
process.env.FUELTRACE_API_PORT = "5173";
await import("../server/index");
