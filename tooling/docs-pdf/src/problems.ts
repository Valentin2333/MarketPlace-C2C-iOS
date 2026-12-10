export interface Problem {
  file: string;
  line: number;
  message: string;
}

export class DocsBuildError extends Error {
  readonly problems: readonly Problem[];

  constructor(problems: readonly Problem[]) {
    super(`${problems.length} problem(s) found in docs/pdf/src`);
    this.name = "DocsBuildError";
    this.problems = problems;
  }
}

export function formatProblem(problem: Problem): string {
  return `docs/pdf/src/${problem.file}:${problem.line}  ${problem.message}`;
}
