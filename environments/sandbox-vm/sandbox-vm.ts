// VMの元になるテンプレートを作る。
//   bun sandbox-vm.ts template   リモートの template-setup.sh で、テンプレートを作り直す
import { tmpdir } from "node:os";

const remote = "https://github.com/RateteDev/harness-settings";
const template = "sandbox-vm-base:latest";
const builder = "sandbox-vm-template-builder";

async function sbx(...args: string[]): Promise<void> {
  // sbx には今いるディレクトリをVMへつなぐコマンドがあるため、手元のディレクトリから呼ばない。
  const proc = Bun.spawn(["sbx", ...args], { cwd: tmpdir(), stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  if (code !== 0) throw new Error(`sbx ${args[0]} が失敗しました（${code}）: ${(err || out).trim().slice(-500)}`);
}

async function buildTemplate() {
  await sbx("rm", "--force", builder).catch(() => {});
  try {
    await sbx("create", "--name", builder, "shell");
    // 全体の方針のままでは道具の導入元に届かないため、このVMだけすべて許可する。
    await sbx("policy", "allow", "network", "--sandbox", builder, "**");
    await sbx("exec", builder, "bash", "-c", `git clone --depth 1 ${remote} /tmp/repo && /tmp/repo/environments/sandbox-vm/template-setup.sh && rm -rf /tmp/repo`);
    await sbx("stop", builder);
    await sbx("template", "rm", "--force", template).catch(() => {});
    await sbx("template", "save", builder, template);
  } finally {
    await sbx("rm", "--force", builder).catch(() => {});
  }
}

if (process.argv[2] !== "template") {
  console.error("使い方: bun sandbox-vm.ts template");
  process.exit(2);
}
await buildTemplate();
