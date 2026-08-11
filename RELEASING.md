# Releasing the `sightspool` npm CLI

Publishing is an explicit human gate. A green local pack test or an unclaimed
package name does not authorize `npm publish`.

After release approval:

1. Confirm the intended npm identity with `npm whoami`.
2. Re-check the exact name immediately before release with
   `npm view sightspool name version --json`. A 404 only means the name appears
   unclaimed; it is not release authorization.
3. Run `npm ci && npm run verify` from this repository.
4. Inspect `npm pack --dry-run` and confirm the tarball contains only the CLI,
   shared protocol, package documentation, changelog, and licence.
5. Publish the approved version with npm provenance.
6. From a new temporary directory, run the registry-backed release gate:

   ```bash
   npx --yes sightspool@<approved-version> --version
   npx --yes sightspool@<approved-version> audit --agent prompt --json
   ```

7. Confirm the JSON envelope is `schemaVersion: 1`, `status: prompt_ready`, and
   contains the complete protocol. Do not call the release complete until this
   published-package smoke test passes.
