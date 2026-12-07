<p align="center">
  <br>
  <br>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../../assets/logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="../../assets/logo-light.svg">
    <img src="../../assets/logo-light.svg" alt="harness-settings logo" width="288">
  </picture>
  <br>
</p>
<p align="center">
  <a href="#structure"><img src="https://img.shields.io/badge/harness-Claude%20Code%20%2F%20agy-4f46e5" alt="Target harnesses: Claude Code / agy"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-2EA44F" alt="License: MIT"></a>
</p>
<p align="center">
  <a href="../../README.md">日本語</a> ・ English
</p>
<br/>

# harness-settings

Compose shared behavioral rules, development skills, environment prompts, and safety hooks across Claude Code and Antigravity CLI (`agy`) without duplication.

- 🧩 Separate shared rules, environment definitions, and role personas across `global/`, `environments/`, and `personas/`
- 🔗 Keep prompts, skills, and hooks synchronized across harnesses via symlinks and a `SessionStart` (`git pull`) hook
- 🛡️ Block unsafe commands and unwanted interactive tools with `PreToolUse` hooks and deny rules
- 🔐 Keep API keys out of the repository and inject them from the host via `sbx secret`

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/overview-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="../../assets/overview-light.svg">
  <img src="../../assets/overview-light.svg" alt="Three-layer composition diagram: global/, environments/, and personas/ are composed and synced via symlinks and SessionStart git pull hooks into Claude Code and Antigravity CLI (agy), while secrets stay outside the repository in sbx secret.">
</picture>

## Structure

| Directory | Role |
|---|---|
| [`global/`](../../global/system-prompt.md) | Shared system prompt and 16 rule/development skills |
| [`environments/`](../../environments/sandbox-vm/README.md) | Per-environment prompts, settings, and guard hooks ([sandbox-vm](../../environments/sandbox-vm/README.md) ・ [windows](../../environments/windows/environment-prompt.md)) |
| [`personas/`](../../personas/minto/README.md) | Role-specific persona definitions and launcher ([@minto](../../personas/minto/README.md) ・ [@win](../../personas/win/AGENTS.md)) |

## Usage

See [sandbox-vm](../../environments/sandbox-vm/README.md) for full VM provisioning steps and [minto](../../personas/minto/README.md) for persona startup details.

```sh
# Clone the repository on the host (first time only)
git clone --depth 1 https://github.com/RateteDev/harness-settings
# Build the sandbox VM base template
bash harness-settings/environments/sandbox-vm/template-create.sh
# Start the @minto persona with Remote Control inside the VM
~/.local/share/harness-settings/personas/minto/start.sh --remote-control
```

## Notes

- Never commit API keys or tokens; inject secrets from the host with `sbx secret`.
- `environments/windows/` intentionally contains only `environment-prompt.md` without host-specific scripts or local paths.
- The `SessionStart` hook syncs with `git pull --ff-only`, so uncommitted local changes skip automatic updates.
- Deleting a sandbox VM erases local files and conversation state, so push outputs you want to keep to GitHub.

## License

[MIT License](../../LICENSE)
