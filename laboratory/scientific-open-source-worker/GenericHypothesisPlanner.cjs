"use strict";
/**
 * Data-only scientific hypothesis planner. Never deploys, signs or executes.
 * A caller-supplied ABI/AST cannot establish verified provenance or EVM proof.
 */
const crypto = require("node:crypto");
const hash = value => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
const isHash = s => typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
const allowedTypes = new Set(["address","uint256","bool","bytes32"]);
const exactSignature = entry => entry.name + "(" + entry.inputs.map(x => x.type).join(",") + ")";
function functionEntries(abi) {
  if (!Array.isArray(abi)) return [];
  return abi.filter(x => x && x.type === "function" && typeof x.name === "string" &&
    Array.isArray(x.inputs) && x.inputs.every(i => i && typeof i.type === "string") &&
    Array.isArray(x.outputs) && typeof x.stateMutability === "string");
}
function discover({abi, ast, source}) {
  if (!source || !isHash(source.sourceSha256) || !isHash(source.astSha256) ||
      !isHash(source.abiSha256) || !Array.isArray(ast?.paths) ||
      hash(abi) !== source.abiSha256 || hash(ast) !== source.astSha256) {
    return {status:"BLOCKED_UNVERIFIED_INPUT_IDENTITY", hypotheses:[]};
  }
  // AST facts are proposals, not verified until an external compiler/source review.
  const entries = functionEntries(abi);
  const known = new Set();
  const hypotheses = [];
  for (const fn of entries) {
    const sig = exactSignature(fn);
    if (known.has(sig)) return {status:"BLOCKED_AMBIGUOUS_ABI",hypotheses:[]};
    known.add(sig);
    if (!["nonpayable","payable"].includes(fn.stateMutability) ||
        fn.inputs.length === 0 || !fn.inputs.every(i => allowedTypes.has(i.type))) continue;
    const paths = ast.paths.filter(p => p && p.signature === sig &&
      p.kind === "STATE_WRITE" && typeof p.path === "string" && p.path.length > 0 &&
      typeof p.stateVariable === "string" && p.stateVariable.length > 0);
    if (paths.length !== 1) continue;
    const p = paths[0];
    if ((p.unresolvedReferences!==undefined &&
         (!Number.isSafeInteger(p.unresolvedReferences)||p.unresolvedReferences<0)) ||
        (p.externalCallReferences!==undefined &&
         (!Number.isSafeInteger(p.externalCallReferences)||p.externalCallReferences<0))) continue;
    const core = {signature:sig, sourceSha256:source.sourceSha256,
      astSha256:source.astSha256, abiSha256:source.abiSha256,
      astPath:p.path, stateVariable:p.stateVariable,
      unresolvedReferences:p.unresolvedReferences||0,
      externalCallReferences:p.externalCallReferences||0,
      executionSafety:"SOURCE_ONLY_REVIEW_REQUIRED"};
    hypotheses.push({
      id:hash(core), status:"HYPOTHESIS_ONLY", ...core,
      hypothesis:"Calling "+sig+" may update "+p.stateVariable,
      prediction:"With verified preconditions and a nonzero expected effect, a mined success should change the measured target state",
      counterexample:"A mined success with verified preconditions but no predicted state effect challenges the hypothesis; a revert alone does not refute it",
      prerequisites:["independent source + compiler identity review",
        "explicit bounded calldata and caller policy",
        "local EVM state snapshots and mined receipt",
        "independent witness reconciliation"],
      evidenceStatus:"NOT_EXECUTED", scientificVerdict:"INCONCLUSIVE",
      compatibilityVerdict:"NOT_EVALUATED", candidateAdmission:"NOT_ADMITTED"
    });
  }
  return {schemaVersion:"OECL_GENERIC_HYPOTHESES_V1",
    status:"SOURCE_IDENTITY_UNATTESTED", executionAuthorized:false,
    hypotheses:hypotheses.sort((a,b)=>a.signature.localeCompare(b.signature))};
}
// Derive only behavior proven by the exact function body. Unhandled ASTs abstain.
function constantBooleanBehavior(abi, ast, contractName, signature){
  const entries=functionEntries(abi).filter(entry=>exactSignature(entry)===signature);
  if(entries.length!==1 || entries[0].outputs.length!==1 || entries[0].outputs[0].type!=="bool") return null;
  const contracts=ast?.nodes?.filter(node=>node.nodeType==="ContractDefinition"&&node.name===contractName);
  if(contracts?.length!==1)return null;
  const functions=contracts[0].nodes.filter(node=>node.nodeType==="FunctionDefinition"&&
    node.kind==="function"&&node.implemented&&
    node.name+"("+node.parameters.parameters.map(parameter=>parameter.typeDescriptions?.typeString).join(",")+")"===signature);
  if(functions.length!==1||functions[0].modifiers?.length!==0)return null;
  const statements=functions[0].body?.statements;
  const returned=statements?.[0]?.expression;
  if(statements?.length!==1||statements[0].nodeType!=="Return"||
    returned?.nodeType!=="Literal"||returned.kind!=="bool"||!["true","false"].includes(returned.value))return null;
  return {mechanism:"UNCONDITIONAL_BOOLEAN_RETURN",value:returned.value==="true",location:statements[0].src};
}
function assess(hypothesis, evidence) {
  if (!hypothesis || hypothesis.status !== "HYPOTHESIS_ONLY" ||
      !isHash(hypothesis.id) || !isHash(hypothesis.sourceSha256)) {
    return {status:"REJECTED_MALFORMED_HYPOTHESIS",verdict:"INCONCLUSIVE"};
  }
  // No unsigned, caller-provided witness may be self-promoted to verified.
  // This layer deliberately has no trusted reviewer/receipt verification API.
  return {id:hypothesis.id, status:evidence ? "EVIDENCE_AWAITING_INDEPENDENT_VERIFICATION" :
    "NOT_EXECUTED", verdict:"INCONCLUSIVE", compatibilityVerdict:"NOT_EVALUATED",
    candidateAdmission:"NOT_ADMITTED", executionAuthorized:false};
}
module.exports={discover,assess,hash,constantBooleanBehavior};
