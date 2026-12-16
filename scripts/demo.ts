import { demoCommands, type ExpiryBoundary } from "../shared/api";
const [command, boundary, ...extra] = process.argv.slice(2);
if (
  !demoCommands.some((item) => item === command) ||
  extra.length ||
  (boundary &&
    (command !== "expiry" || !["before", "at", "after"].includes(boundary)))
) {
  console.error(
    "npm run demo -- <" + demoCommands.join("|") + "> [before|at|after]",
  );
  process.exitCode = 1;
} else {
  try {
    const response = await fetch(
      "http://127.0.0.1:" +
        (process.env.FUELTRACE_API_PORT ?? "4174") +
        "/api/actions",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "demo",
          command,
          ...(boundary ? { boundary: boundary as ExpiryBoundary } : {}),
        }),
      },
    );
    const body: unknown = await response.json();
    console.log(JSON.stringify(body, null, 2));
    if (!response.ok) process.exitCode = 1;
  } catch {
    console.error("Сначала запустите npm run dev.");
    process.exitCode = 1;
  }
}
