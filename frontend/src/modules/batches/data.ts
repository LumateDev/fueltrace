import source from "../../../../data/example.json";
export function getAvailableGrades(): readonly string[] {
  return [...new Set(source.passports.map((passport) => passport.grade))];
}
