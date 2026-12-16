import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { root } from "../config";
import { storage } from "../data/storage";
import type { PassportStatus } from "../../shared/api";

export interface PdfCheck {
  status: PassportStatus;
  sha256?: string;
  bytes?: Buffer;
}
export async function verifyPdf(
  path: string,
  expected: string,
): Promise<PdfCheck> {
  if (!/^(?:passports\/(?:scenarios\/)?|uploaded\/)[A-Z0-9-]+\.pdf$/.test(path))
    return { status: "ReadError" };
  let bytes: Buffer;
  try {
    if (path.startsWith("uploaded/")) {
      const record = storage.readPdf(path.slice("uploaded/".length, -4));
      if (!record) return { status: "MissingFile" };
      bytes = record;
    } else bytes = await readFile(resolve(root, "data", path));
  } catch (error) {
    return {
      status:
        error instanceof Error && "code" in error && error.code === "ENOENT"
          ? "MissingFile"
          : "ReadError",
    };
  }
  const sha256 = "0x" + createHash("sha256").update(bytes).digest("hex");
  return sha256 === expected
    ? { status: "Verified", sha256, bytes }
    : { status: "HashMismatch", sha256 };
}
