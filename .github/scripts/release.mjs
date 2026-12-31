import { parseArgs } from "node:util";
import semanticReleaseCore, { getLogger, resolveConfig, resolveEnvCi } from "@semantic-release/core";

const { values } = parseArgs({
  options: {
    "dry-run": { type: "boolean", short: "d", default: false },
    ci: { type: "boolean" },
  },
  allowNegative: true,
  strict: true,
});

const cliOptions = {};
if (values["dry-run"]) {
  cliOptions.dryRun = true;
}
if (values.ci !== undefined) {
  cliOptions.ci = values.ci;
}

const cwd = process.cwd();
const env = process.env;
const stdout = process.stdout;
const stderr = process.stderr;
const envCi = resolveEnvCi({ env, cwd });
const { isCi, isPr } = envCi;

const context = { cwd, env, stdout, stderr, envCi };
context.logger = getLogger(context);

let coreInvoked = false;

try {
  const { options: resolvedOptions, plugins } = await resolveConfig(context, cliOptions, {
    buildPlugins: true,
  });

  const noCi = Boolean(resolvedOptions.noCi);

  if (isCi && isPr && !noCi) {
    context.logger.log("This run was triggered by a pull request and therefore a new version won't be published.");
  } else {
    if (!isCi && !resolvedOptions.dryRun && !noCi) {
      resolvedOptions.dryRun = true;
      context.logger.warn("This run was not triggered in a known CI environment, running in dry-run mode.");
    }

    context.options = resolvedOptions;
    coreInvoked = true;
    await semanticReleaseCore({ context, plugins });
  }
} catch (error) {
  if (!coreInvoked) {
    context.logger.error("Failed to initialize release: %s", error?.message ?? String(error));
  }
  process.exitCode = 1;
}
