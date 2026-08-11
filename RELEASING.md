# Releasing the `sightspool` npm CLI

Publishing is an explicit human gate. A green local pack test or an available
package version does not authorize `npm publish`.

The `sightspool` package uses npm trusted publishing. npm accepts publish-only
OIDC credentials from the public `sightspool/claude-plugins` repository's
`.github/workflows/publish.yml`; the workflow does not use an npm token. Do not
add `NPM_TOKEN` back to the repository.

After release approval:

1. Confirm the approved version in `package.json` and `CHANGELOG.md`.
2. Re-check the registry immediately before release with
   `npm view sightspool name version dist-tags --json`.
3. Run `npm ci && npm run verify` from this repository.
4. Inspect `npm pack --dry-run` and confirm the tarball contains only the CLI,
   shared protocol, package documentation, changelog, and licence.
5. Push the release commit and require green CI for that exact commit.
6. Dispatch the trusted workflow with the exact approved version:

   ```bash
   gh workflow run publish.yml --repo sightspool/claude-plugins \
     --ref main -f version=<approved-version>
   ```

   The workflow reruns verification and publishes with npm provenance. Inspect
   the completed run and registry attestation rather than trusting dispatch.
7. From a new temporary directory, run the registry-backed release gate:

   ```bash
   npx --yes sightspool@<approved-version> --version
   npx --yes sightspool@<approved-version> audit --agent prompt --json
   ```

8. Confirm the JSON envelope is `schemaVersion: 1`, `status: prompt_ready`, and
   contains the complete protocol. Do not call the release complete until this
   published-package smoke test passes.
