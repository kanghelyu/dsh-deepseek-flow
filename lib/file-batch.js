import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

export async function readIfPresent(path) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

function fileKey(path) {
  const target = resolve(path);
  return process.platform === "win32" ? target.toLowerCase() : target;
}

// Prepare every replacement beside its destination before publishing any.
// Renames are atomic per file. On a failed save, roll back published files in
// reverse order. This protects against I/O exceptions, not a machine crash.
export class FileBatch {
  entries = new Map();
  observed = new Map();

  // Reconciliation and staging must share a baseline. A second read between
  // them could bless an intervening edit and overwrite it during commit.
  async observe(path) {
    const key = fileKey(path);
    if (!this.observed.has(key)) this.observed.set(key, await readIfPresent(path));
    return this.observed.get(key);
  }

  async stage(path, content) {
    const target = resolve(path);
    const key = fileKey(target);
    if (this.entries.has(key)) throw new Error(`Duplicate document destination: ${path}`);
    const previous = await this.observe(target);
    this.entries.set(key, { target, content, previous });
    return previous !== content;
  }

  async commit() {
    const changes = [...this.entries.values()].filter((file) => file.previous !== file.content);
    const published = [];
    try {
      for (const file of changes) {
        const dir = dirname(file.target);
        await mkdir(dir, { recursive: true });
        file.temp = join(dir, `.df-${randomUUID()}.tmp`);
        await writeFile(file.temp, file.content, { flag: "wx", mode: 0o600 });
      }
      for (const file of changes) {
        if (await readIfPresent(file.target) !== file.previous) {
          throw new Error(`Document changed while saving: ${file.target}. Reload and merge.`);
        }
        await rename(file.temp, file.target);
        published.push(file);
      }
    } catch (error) {
      const failures = [];
      for (const file of published.reverse()) {
        try {
          if (await readIfPresent(file.target) !== file.content) {
            throw new Error(`Concurrent edit prevented rollback: ${file.target}`);
          }
          if (file.previous === null) await rm(file.target);
          else {
            await writeFile(file.temp, file.previous, { flag: "wx", mode: 0o600 });
            await rename(file.temp, file.target);
          }
        } catch (failure) {
          failures.push(failure);
        }
      }
      if (failures.length) throw new AggregateError([error, ...failures], `${error.message}. Rollback incomplete: ${failures.map((item) => item.message).join(", ")}`);
      throw error;
    } finally {
      await Promise.allSettled(changes.filter((file) => file.temp).map((file) => rm(file.temp, { force: true })));
    }
  }
}
