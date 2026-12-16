import type { ServerResponse } from "node:http";
import type { ChainContext } from "../chain/client";
import { metadata } from "../../shared/metadata";
import { findPassport } from "../services/snapshot";
import { verifyPdf } from "../services/passports";
import { json } from "./responses";

export async function servePassport(
  response: ServerResponse,
  chain: ChainContext,
  batchId: string,
  variant: "original" | "altered" | "missing",
) {
  const passport = await findPassport(chain, batchId);
  if (passport.status) return json(response, 404, { status: passport.status });
  if (!passport.metadata || !passport.sha256)
    return json(response, 404, { status: "MissingMetadata" });
  let path = passport.metadata.pdfPath;
  if (variant !== "original") {
    if (batchId !== metadata.passportCheck.batchId)
      return json(response, 404, { status: "MissingFile" });
    path =
      variant === "altered"
        ? metadata.passportCheck.alteredPdfPath
        : metadata.passportCheck.missingPdfPath;
  }
  const result = await verifyPdf(path, passport.sha256);
  if (result.status !== "Verified" || !result.bytes) {
    const code =
      result.status === "HashMismatch"
        ? 409
        : result.status === "MissingFile"
          ? 404
          : 500;
    return json(response, code, {
      status: result.status,
      sha256: result.sha256,
      expected: passport.sha256,
    });
  }
  response.writeHead(200, {
    "Content-Type": "application/pdf",
    "Content-Length": result.bytes.length,
    "Content-Disposition": `inline; filename="${passport.metadata.passportId}.pdf"`,
    "X-Passport-Sha256": result.sha256 ?? "",
  });
  response.end(result.bytes);
}
