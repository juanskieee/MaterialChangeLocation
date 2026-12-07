# MaterialChangeLocation development rules

## Keep code simple (Ponytail)

- Prefer the smallest clear change that solves the actual problem. Avoid overengineering and unnecessary abstractions or dependencies.
- Follow existing ASP.NET MVC and .NET Framework 4.8 conventions. Keep code readable, beginner-friendly, and easy to debug.
- Use descriptive names and short comments explaining non-obvious decisions.
- Preserve working logic, validation, error handling, and expected outputs. Do not refactor unrelated code.
- For classic project files, explicitly include new source files in the project and verify compilation.
- Measure performance before and after optimization; report actual results.

## Git workflow

- Check the current default branch before starting. The current baseline is master; use main if the repository is migrated to main.
- Make changes on a separate branch and open a pull request for review. Do not push directly to the shared baseline.
- After merging, synchronize a clean local baseline using git sync, configured for the actual default branch.
- Use Official Chat #1 for coordination, test results, and PR updates. Distinguish static review from actual build and runtime tests.

## Production safeguards

- Do not modify database schemas, stored procedures, or production configuration without explicit approval.
- Never commit credentials, connection strings containing secrets, private data, or sensitive infrastructure details.
- Preserve barcode scanning and material location update behavior unless a requested change requires otherwise.
- Build and test relevant changes before declaring them verified. Document any tests that could not be run.
