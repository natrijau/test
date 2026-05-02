export interface RunOutput {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
}
