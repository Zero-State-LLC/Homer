import type { Processes, runOpenHandsQualificationDryRun } from "@zs-home/curator-host-docker";

export function runQualificationCli(
  argv: string[],
  deps?: {
    isWsl2Host?: () => boolean;
    runProcess?: (
      command: string,
      args: readonly string[],
      options: { cwd?: string; timeoutMs: number },
    ) => ReturnType<Processes["run"]>;
    runDryRun?: typeof runOpenHandsQualificationDryRun;
    repoRoot?: string;
    stdout?: (line: string) => void;
    stderr?: (line: string) => void;
  },
): Promise<number>;
