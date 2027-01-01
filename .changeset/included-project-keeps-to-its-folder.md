---
'@likec4/language-server': patch
'@likec4/language-services': patch
'@likec4/vite-plugin': patch
'likec4': patch
---

With `--project` in the CLI, or `includeProjects` with a single project, source files outside of every project folder are no longer added to that project. They stay in the `default` project, as without the option. To keep such files in a project, move them into its folder or add their folder to `include.paths` in the project config.
