/** Only a file-format check. This does not verify its content or blockchain hash. */
export async function isPdfFile(file: File): Promise<boolean> {
  if (!file.name.toLowerCase().endsWith(".pdf")) return false;
  const header = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer());
  return header === "%PDF-";
}
