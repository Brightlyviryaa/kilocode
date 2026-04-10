import * as vscode from "vscode"
import { exec } from "../util/process"

/** Returns true if `cwd` is inside a git working tree (implies git is installed). */
export async function isGitRepo(cwd?: string): Promise<boolean> {
  if (!cwd) return false
  try {
    await exec("git", ["rev-parse", "--is-inside-work-tree"], { cwd })
    return true
  } catch {
    return false
  }
}

export interface GitRepoHost {
  postMessage(msg: unknown): void
  startStatsPolling(): void
  stopStatsPolling(): void
}

/**
 * Run initial git check, start stats if applicable, and install a watcher
 * that re-checks on `.git` create/delete. Returns a Disposable.
 */
export async function initGitWatcher(root: string | undefined, host: GitRepoHost): Promise<vscode.Disposable> {
  const repo = await isGitRepo(root)
  host.postMessage({ type: "gitStatus", repo })
  if (repo) host.startStatsPolling()
  if (!root) return { dispose() {} }
  const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(root, ".git"))
  const check = () => {
    isGitRepo(root).then((r) => {
      host.postMessage({ type: "gitStatus", repo: r })
      if (r) host.startStatsPolling()
      else host.stopStatsPolling()
    })
  }
  watcher.onDidCreate(check)
  watcher.onDidDelete(check)
  return watcher
}
