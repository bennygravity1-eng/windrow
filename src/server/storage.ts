import fs from "node:fs/promises";
import path from "node:path";
import { dataRoot } from "@/server/config";

function objectsRoot(): string {
  return path.join(dataRoot(), "objects");
}

export function objectPath(key: string): string {
  if (!/^[A-Za-z0-9._/-]+$/.test(key) || key.includes("..")) {
    throw new Error("Invalid object key.");
  }
  const root = path.resolve(objectsRoot());
  const target = path.resolve(root, key);
  if (!target.startsWith(`${root}${path.sep}`)) {
    throw new Error("Object key escapes the storage root.");
  }
  return target;
}

export async function putObject(key: string, data: Uint8Array): Promise<string> {
  const target = objectPath(key);
  await fs.mkdir(path.dirname(target), { recursive: true });
  try {
    await fs.access(target);
    return key;
  } catch {
    // Object does not exist yet.
  }
  const temporary = `${target}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(temporary, data);
  await fs.rename(temporary, target);
  return key;
}

export async function removeProjectObjects(projectId: string): Promise<void> {
  if (!/^[A-Za-z0-9-]+$/.test(projectId)) return;
  await fs.rm(path.join(objectsRoot(), "uploads", projectId), { recursive: true, force: true });
}
