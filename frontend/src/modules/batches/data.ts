import source from "../../../../data/example.json";
import firstPassportUrl from "../../../../data/passports/PASSPORT-001.pdf?url";
import secondPassportUrl from "../../../../data/passports/PASSPORT-002.pdf?url";
import type { Batch } from "./types";

const passportUrls: Readonly<Record<string, string>> = {
  "passports/PASSPORT-001.pdf": firstPassportUrl,
  "passports/PASSPORT-002.pdf": secondPassportUrl,
};

/** The original dataset is read here; components don't depend on its JSON structure. */
export function getInitialBatches(): Batch[] {
  return source.passports.map((passport) => {
    const passportUrl = passportUrls[passport.pdfPath];
    if (!passportUrl) {
      throw new Error(`Не найден учебный паспорт ${passport.pdfPath}.`);
    }
    return {
      number: passport.batchId,
      grade: passport.grade,
      passportUrl,
      verificationId: passport.batchId,
    };
  });
}

export function getAvailableGrades(): readonly string[] {
  return [...new Set(source.passports.map((passport) => passport.grade))];
}
