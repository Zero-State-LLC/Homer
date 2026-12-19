/**
 * The only place the adapter starts programs. Commands never go through a shell, and the
 * child gets a minimal environment plus only the variables a call names.
 */
import { spawn } from "node:child_process";

export interface ProcessResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly signal?: NodeJS.Signals | null;
  readonly timedOut?: boolean;
}

export interface RunOptions {
  /** Extra environment variables for this call only. */
  readonly env?: Readonly<Record<string, string>>;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
}

/** A long-running child with piped standard input and output. */
export interface InteractiveProcess {
  write(chunk: string): void;
  endInput(): void;
  onStdout(listener: (chunk: string) => void): void;
  /** Resolves with the exit code once the child has exited. */
  readonly exited: Promise<number>;
  kill(): void;
  readonly stderr?: () => string;
  readonly signal?: () => NodeJS.Signals | null;
  readonly timedOut?: () => boolean;
}

export interface Processes {
  run(command: string, args: readonly string[], options?: RunOptions): Promise<ProcessResult>;
  start(command: string, args: readonly string[], options?: RunOptions): InteractiveProcess;
}

/** Output kept per stream. Anything past it is dropped, so a noisy child cannot exhaust memory. */
export const MAX_CAPTURE_CHARS = 1024 * 1024;
/**
 * Input queued for a child that is not reading it. Past this, the child is killed, so a harness
 * that stops reading cannot make the host buffer replies without bound.
 */
export const MAX_PENDING_INPUT_BYTES = 1024 * 1024;

const PASSED_THROUGH = ["PATH", "HOME", "DOCKER_HOST", "DOCKER_CONTEXT", "DOCKER_CONFIG"];

function childEnv(extra: Readonly<Record<string, string>> = {}): Record<string, string> {
  const env: Record<string, string> = {};
  for (const name of PASSED_THROUGH) {
    const value = process.env[name];
    if (value !== undefined) env[name] = value;
  }
  return { ...env, ...extra };
}

function appendBounded(current: string, chunk: string): string {
  const remaining = MAX_CAPTURE_CHARS - current.length;
  return remaining > 0 ? current + chunk.slice(0, remaining) : current;
}

/** Real processes, for the host. */
export const nodeProcesses: Processes = {
  run(command, args, options = {}) {
    return new Promise((resolve, reject) => {
      const child = spawn(command, [...args], {
        env: childEnv(options.env),
        stdio: ["ignore", "pipe", "pipe"],
        shell: false,
        signal: options.signal,
      });
      let stdout = "";
      let stderr = "";
      let timedOut = false;
      const timer =
        options.timeoutMs === undefined
          ? undefined
          : setTimeout(() => {
              timedOut = true;
              child.kill("SIGKILL");
            }, options.timeoutMs);
      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => {
        stdout = appendBounded(stdout, chunk);
      });
      child.stderr.on("data", (chunk: string) => {
        stderr = appendBounded(stderr, chunk);
      });
      child.on("error", (error) => {
        if (timer !== undefined) clearTimeout(timer);
        reject(error);
      });
      child.on("close", (code, signal) => {
        if (timer !== undefined) clearTimeout(timer);
        resolve({
          code: code ?? -1,
          stdout,
          stderr,
          ...(signal !== null ? { signal } : {}),
          ...(timedOut ? { timedOut: true } : {}),
        });
      });
    });
  },

  start(command, args, options = {}) {
    const child = spawn(command, [...args], {
      env: childEnv(options.env),
      stdio: ["pipe", "pipe", "pipe"],
      shell: false,
    });
    let stderr = "";
    let exitSignal: NodeJS.Signals | null = null;
    let timedOut = false;
    const timer =
      options.timeoutMs === undefined
        ? undefined
        : setTimeout(() => {
            timedOut = true;
            child.kill("SIGKILL");
          }, options.timeoutMs);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderr = appendBounded(stderr, chunk);
    });
    child.stderr.on("error", () => undefined);
    const exited = new Promise<number>((resolve) => {
      child.on("error", () => {
        if (timer !== undefined) clearTimeout(timer);
        resolve(-1);
      });
      child.on("close", (code, signal) => {
        if (timer !== undefined) clearTimeout(timer);
        exitSignal = signal;
        resolve(code ?? -1);
      });
    });
    // A closed pipe surfaces as an error event; the exit code already reports the failure.
    child.stdin.on("error", () => undefined);
    return {
      write: (chunk) => {
        if (!child.stdin.writable) return;
        child.stdin.write(chunk);
        if (child.stdin.writableLength > MAX_PENDING_INPUT_BYTES) child.kill("SIGKILL");
      },
      endInput: () => child.stdin.end(),
      onStdout: (listener) => child.stdout.on("data", listener),
      exited,
      kill: () => {
        if (timer !== undefined) clearTimeout(timer);
        child.kill("SIGKILL");
      },
      stderr: () => stderr,
      signal: () => exitSignal,
      timedOut: () => timedOut,
    };
  },
};
