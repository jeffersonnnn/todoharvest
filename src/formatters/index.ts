import type { Formatter, OutputFormat } from "./types";

export * from "./types";
export * from "./group";

const registry = new Map<OutputFormat, Formatter>();

/**
 * Register a formatter implementation. Registering a formatter with
 * a name that already exists replaces the previous implementation.
 */
export function registerFormatter(formatter: Formatter): void {
  registry.set(formatter.name, formatter);
}

/** List the names of all currently registered output formats. */
export function listFormats(): OutputFormat[] {
  return Array.from(registry.keys()).sort();
}

export function isOutputFormat(value: string): value is OutputFormat {
  return value === "markdown" || value === "json" || value === "table";
}

/**
 * Look up a formatter by name, throwing a descriptive error if the
 * format is unknown or has not been registered.
 */
export function getFormatter(name: string): Formatter {
  if (!isOutputFormat(name)) {
    throw new Error(
      `Unknown output format "${name}". Expected one of: markdown, json, table.`,
    );
  }

  const formatter = registry.get(name);
  if (!formatter) {
    const available = listFormats();
    throw new Error(
      `Output format "${name}" is not available.` +
        (available.length > 0 ? ` Registered formats: ${available.join(", ")}.` : ""),
    );
  }

  return formatter;
}
