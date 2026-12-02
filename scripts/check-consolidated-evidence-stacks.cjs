"use strict";
/**
 * Invariant gate for a real two-parent Git integration of two independently
 * tested, *still unmerged* scientific stacks. Detects accidental partial
 * copying, unexplained new work, and changed research or evidence bytes.
 * It does NOT attest the security of Solmate or execute a Solidity test.
 */
const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const RESEARCH="c7fb535fba976488f3a0c24dba2b700b5938dbfd";
const QUALITY="1e8008fbf8a1af9ad5babfc6c8737e593693167f";
const SHARED_MAIN="2de920f3ceeb1ed2a5256f6123fb10841d5818cb";
const CONSOLIDATED_MAIN="f7d64eaa0da0f46cc6a916c46830cecdb1533771";
const ORIGINAL_51="4c7cd9521a2e0e49754bbff9fc311aad8f181319";
const INTEGRATION_MERGE="e5ee94b89fc6749c108c040a8db120389dc547ff";
const researchFiles={
  ".github/workflows/oecl-auto-counterexample-proposal.yml": "A",
  ".github/workflows/oecl-erc4626-blind-probe.yml": "A",
  ".github/workflows/oecl-erc4626-vault-local-evm.yml": "A",
  ".github/workflows/oecl-reusable-vault-grammar.yml": "A",
  ".github/workflows/oecl-solmate-independent-vault.yml": "A",
  ".github/workflows/oecl-vault-donation-counterexample.yml": "A",
  "docs/oecl-auto-counterexample-proposal.md": "A",
  "docs/oecl-erc4626-vault-experiment.md": "A",
  "docs/oecl-independent-second-evm-reproduction.md": "A",
  "docs/oecl-reusable-vault-grammar.md": "A",
  "docs/oecl-solmate-cross-vault.md": "A",
  "docs/oecl-vault-donation-counterexample.md": "A",
  "laboratory/scientific-open-source-worker/ReusableVaultOperationGrammar.cjs": "A",
  "laboratory/scientific-open-source-worker/SolmateCrossVaultProtocol.cjs": "A",
  "laboratory/scientific-open-source-worker/SourceBoundExperimentProposalPlanner.cjs": "A",
  "laboratory/scientific-open-source-worker/VaultAssetFlowProtocol.cjs": "A",
  "laboratory/scientific-open-source-worker/VaultDonationCounterexample.cjs": "A",
  "laboratory/scientific-open-source-worker/replay-auto-counterexample-second-evm.cjs": "A",
  "laboratory/scientific-open-source-worker/run-auto-counterexample-proposal.cjs": "A",
  "laboratory/scientific-open-source-worker/run-erc4626-blind-source-probe.cjs": "A",
  "laboratory/scientific-open-source-worker/run-erc4626-vault-evm.cjs": "A",
  "laboratory/scientific-open-source-worker/run-reusable-vault-grammar-evm.cjs": "A",
  "laboratory/scientific-open-source-worker/run-solmate-cross-vault-evm.cjs": "A",
  "laboratory/scientific-open-source-worker/run-vault-donation-counterexample.cjs": "A",
  "scripts/check-auto-counterexample-falsifiers.cjs": "A",
  "scripts/check-auto-counterexample-proposal.test.cjs": "A",
  "scripts/check-erc4626-vault-protocol.test.cjs": "A",
  "scripts/check-erc4626-vault-witness-falsifiers.cjs": "A",
  "scripts/check-independent-second-evm-discrepancies.cjs": "A",
  "scripts/check-reusable-vault-grammar.test.cjs": "A",
  "scripts/check-reusable-vault-witness-falsifiers.cjs": "A",
  "scripts/check-solmate-cross-vault-falsifiers.cjs": "A",
  "scripts/check-solmate-pinned-source.cjs": "A",
  "scripts/check-vault-donation-counterexample.test.cjs": "A",
  "scripts/check-vault-donation-falsifiers.cjs": "A",
  "scripts/compare-auto-counterexample-independent-evms.cjs": "A",
  "scripts/review-auto-counterexample-proposal.cjs": "A",
  "scripts/review-erc4626-vault-flow.cjs": "A",
  "scripts/review-reusable-vault-grammar.cjs": "A",
  "scripts/review-solmate-cross-vault-evm.cjs": "A",
  "scripts/review-vault-donation-counterexample.cjs": "A"
};
const qualityFiles={
  ".github/workflows/oecl-reproduction-quality-bridge.yml": "A",
  ".github/workflows/web-scientific-dossier.yml": "M",
  "docs/oecl-portable-quality-verifier.md": "A",
  "docs/oecl-reproduced-evm-quality-bridge.md": "A",
  "docs/oecl-scientific-claim-ledger.md": "A",
  "docs/oecl-scientific-quality-contract.md": "A",
  "web/scripts/check-browser-user-journey.mjs": "M",
  "web/scripts/check-portable-scientific-quality.mjs": "A",
  "web/scripts/check-reproduced-scientific-addendum.mjs": "A",
  "web/scripts/check-scientific-claim-ledger.mjs": "A",
  "web/scripts/check-scientific-quality-contract.mjs": "A",
  "web/scripts/check-vault-reproduction-falsifiers.mjs": "A",
  "web/scripts/smoke-scientific-dossier.mjs": "M",
  "web/scripts/verify-quality-artifact.mjs": "A",
  "web/scripts/verify-vault-reproduction.mjs": "A",
  "web/src/app/api/scientific/dossier/route.ts": "M",
  "web/src/app/api/scientific/quality/route.ts": "A",
  "web/src/app/api/scientific/quality/verify/route.ts": "A",
  "web/src/app/api/scientific/standards-pair/route.ts": "M",
  "web/src/components/DocumentaryPairExplorer.tsx": "M",
  "web/src/components/ReproducedVaultResearchPanel.tsx": "A",
  "web/src/components/ScientificDossierResults.tsx": "M",
  "web/src/components/ScientificQualityPanel.tsx": "A",
  "web/src/server/oeclReproducedVaultAddendum.ts": "A",
  "web/src/server/oeclReproducedVaultGate.ts": "A",
  "web/src/server/oeclReproducedVaultReviewer.ts": "A",
  "web/src/server/oeclScientificClaimGate.ts": "A",
  "web/src/server/oeclScientificClaimLedger.ts": "A",
  "web/src/server/oeclScientificClaimReviewer.ts": "A",
  "web/src/server/oeclScientificQualityContract.ts": "A",
  "web/src/server/oeclScientificQualityReviewer.ts": "A"
};
const extras={
 "scripts/check-consolidated-evidence-stacks.cjs":"A",
 ".github/workflows/oecl-consolidated-scientific-integrity.yml":"A",
 "docs/oecl-consolidated-scientific-stack.md":"A",
 // Exact reviewed privacy proposals from #50 only, without changing any
 // of the original 72 scientific research or quality-source Git blobs.
 ".github/workflows/oecl-public-private-research-boundary.yml":"A",
 ".gitignore":"M",
 "docs/RESEARCH_BOUNDARY_AUDIT.md":"A",
 "scripts/check-public-research-boundary.cjs":"A",
 "scripts/run-research-memory.ts":"M",
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:10000000}).trim();
assert.equal(git("merge-base",RESEARCH,QUALITY),SHARED_MAIN,
 "UPSTREAM_STACKS_NOT_BASED_ON_SAME_STABLE_MAIN_COMMIT");
const parents=git("rev-list","--parents","-n","1",INTEGRATION_MERGE).split(" ");
assert.deepEqual(parents,[INTEGRATION_MERGE,QUALITY,RESEARCH],
 "ORIGINAL_MERGE_IS_NOT_A_TWO_PARENT_SOURCE_QUALITY_CONSOLIDATION");
for(const ref of [RESEARCH,QUALITY,INTEGRATION_MERGE,CONSOLIDATED_MAIN,ORIGINAL_51]){
 execFileSync("git",["merge-base","--is-ancestor",ref,"HEAD"]);
}
const overlap=Object.keys(researchFiles).filter(x=>Object.hasOwn(qualityFiles,x));
assert.deepEqual(overlap,[],"SCIENTIFIC_SOURCE_QUALITY_PATH_CONFLICT");
const originalExpected=new Map(Object.entries({...researchFiles,...qualityFiles,...extras}));
function diff(base,head) {
 return git("diff","--name-status","--no-renames",base,head).split("\n")
  .filter(Boolean).map(line=>{const [status,...parts]=line.split("\t");return {status,path:parts.join("\t")};});
}
function assertExactPaths(changed,expected) {
 assert.equal(changed.length,expected.size,"CONSOLIDATED_TREE_FILES_MISSING_OR_UNREVIEWED_FILES_ADDED");
 for(const {status,path} of changed){
  assert.equal(expected.get(path),status,"UNEXPECTED_EDIT_IN_CONSOLIDATED_STACK:"+path);
 }
}
assertExactPaths(diff(SHARED_MAIN,ORIGINAL_51),originalExpected);
const sharedRoot="laboratory/orchestration/export-pipeline/ExportPipeline.ts";
const expected=new Map(originalExpected);
expected.set(sharedRoot,"M");
assertExactPaths(diff(CONSOLIDATED_MAIN,"HEAD"),expected);
const approvedMainChanges=diff(SHARED_MAIN,CONSOLIDATED_MAIN);
assert.equal(approvedMainChanges.length,70,"APPROVED_MAIN_INVENTORY_CHANGED");
for(const {path} of approvedMainChanges){
 assert(!originalExpected.has(path),"UNREVIEWED_CROSS_STACK_OVERLAP:"+path);
 if(path!==sharedRoot) assert.equal(git("rev-parse","HEAD:"+path),git("rev-parse",CONSOLIDATED_MAIN+":"+path),"APPROVED_MAIN_BLOB_CHANGED:"+path);
}
const allowedAdaptations=new Set(["docs/oecl-consolidated-scientific-stack.md","scripts/run-research-memory.ts","scripts/check-public-research-boundary.cjs",".github/workflows/oecl-public-private-research-boundary.yml","scripts/check-consolidated-evidence-stacks.cjs",".github/workflows/oecl-consolidated-scientific-integrity.yml","docs/RESEARCH_BOUNDARY_AUDIT.md"]);
for(const path of Object.keys(extras)){
 if(!allowedAdaptations.has(path)) assert.equal(git("rev-parse","HEAD:"+path),git("rev-parse",ORIGINAL_51+":"+path),"ORIGINAL_51_METADATA_CHANGED:"+path);
}
// One explicitly reviewed infrastructure-only adaptation. Preserve the
// original workflow in the parent and pin its replacement, not a wildcard exception.
const bridgePath=".github/workflows/oecl-reproduction-quality-bridge.yml";
const originalBridgeBlob="aeb765ad24b9d4d41aa3c18aab930f4228ed2b7f";
const reviewedBridgeBlob="ab9315281f2a30932c8608f8fd2819cfc94632f8";
function reviewOriginalBytes(origin,files){
 for(const filename of Object.keys(files)){
  const expectedBlob=git("rev-parse",origin+":"+filename);
  const actualBlob=git("rev-parse","HEAD:"+filename);
  if(origin===QUALITY && filename===bridgePath){
   assert.equal(expectedBlob,originalBridgeBlob,"HISTORIC_BRIDGE_CHANGED");
   assert.equal(actualBlob,reviewedBridgeBlob,"REVIEWED_AUDITED_BRIDGE_CHANGED");
   continue;
  }
  assert.equal(actualBlob,expectedBlob,
   "REVIEWED_SCIENTIFIC_SOURCE_OR_QUALITY_CHANGED:"+filename);
 }
}
reviewOriginalBytes(RESEARCH,researchFiles);
reviewOriginalBytes(QUALITY,qualityFiles);
const candidate=git("rev-parse","HEAD");
console.log("OECL_SCIENTIFIC_STACK_CONSOLIDATION_INTEGRITY_PASS",
 JSON.stringify({head:candidate,originalMerge:INTEGRATION_MERGE,
 researchParent:RESEARCH,qualityParent:QUALITY,
 reviewedResearchFiles:Object.keys(researchFiles).length,
 reviewedQualityFiles:Object.keys(qualityFiles).length,
 allowedIntegrationMetadataFiles:Object.keys(extras).length,
 consolidatedMain:CONSOLIDATED_MAIN,
 original51:ORIGINAL_51,
 adaptedSharedRoot:sharedRoot,
 reviewedIntegrationPaths:expected.size,
 overlappingPaths:0,
 originalResearchAndQualityBlobsUnchanged:71,
 reviewedInfrastructureException:{path:bridgePath,originalBlob:originalBridgeBlob,reviewedBlob:reviewedBridgeBlob},
 allResearchAndQualityBlobsByteIdentical:false,
 userMergeRequired:true,
 sourceOrEvmAuthorizedForPublicUse:false,
 independentEthereumConsensus:false,
 candidateAdmission:"NOT_ADMITTED",
 compatibilityVerdict:"NOT_EVALUATED"}));
