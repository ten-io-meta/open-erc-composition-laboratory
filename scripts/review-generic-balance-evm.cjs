"use strict";
/**
 * Independent archived-witness arithmetic/typed event review.
 * Does NOT import the runner's state-transition oracle and cannot authenticate
 * the destroyed in-memory provider after the GitHub job terminates.
 */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const {verifyPlan,verifyWitness,sha256,POLICY,executionSteps,UNMINED_RESULTS}=require("../laboratory/scientific-open-source-worker/GenericBalanceEvmProtocol.cjs");
const digest=x=>crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex");
const ZERO="0x"+"0".repeat(40);
const lower=s=>String(s).toLowerCase();
function independentlyReview(plan,w){
  assert(verifyPlan(plan),"PREREGISTRATION_IDENTITY_NOT_VALID");
  assert(verifyWitness(plan,w),"SCOPED_WITNESS_SCHEMA_FAILED");
  assert.equal(w.scientificVerdict,"INCONCLUSIVE");
  assert.equal(w.crossContractInteroperabilityProven,false);
  assert.equal(w.fixtureHasUnsafeResearchMint,true);
  assert.equal(w.compatibilityVerdict,"NOT_EVALUATED");
  assert.equal(w.candidateAdmission,"NOT_ADMITTED");
  assert.equal(w.outcome,"ISOLATED_GENERIC_BALANCE_TRANSFERS_OBSERVED");
  assert.equal(plan.cases.length,2);
  assert.equal(w.participants.length,2);
  const hashes=new Set(),allDeploys=new Set();
  const minedReceipt=r=>{
    assert(!hashes.has(lower(r.txHash)),"DUPLICATE_MINED_TRANSACTION");
    hashes.add(lower(r.txHash));
    assert(Number.isSafeInteger(r.blockNumber)&&r.blockNumber>0);
    assert.equal(r.status,1);
    assert(typeof r.gasUsed==="string"&&BigInt(r.gasUsed)>0n);
    assert(BigInt(r.gasUsed)<=3000000n);
  };
  const expectedSteps=[
    ["MINT_100", "MINED","oeclResearchMint(address,uint256)",100n,0n,100n],
    ["NO_ALLOWANCE_FROM","EXPECT_UNMINED_REVERT","transferFrom(address,address,uint256)",0n,0n,0n],
    ["TRANSFER_25","MINED","transfer(address,uint256)",-25n,25n,0n],
    ["OVER_BALANCE","EXPECT_UNMINED_REVERT","transfer(address,uint256)",0n,0n,0n],
    ["TRANSFER_ZERO","MINED","transfer(address,uint256)",0n,0n,0n],
    ["ZERO_RECIPIENT","EXPECT_UNMINED_REVERT","transfer(address,uint256)",0n,0n,0n],
    ["TRANSFER_10","MINED","transfer(address,uint256)",-10n,10n,0n]
  ];
  for(let i=0;i<2;i++){
    const p=w.participants[i],d=w.deployments[i];
    assert.equal(p.id,plan.selected[i].id);
    assert.equal(d.id,p.id);
    assert(!allDeploys.has(lower(p.contractAddress)),"FIXTURE_ADDRESS_REUSED");
    allDeploys.add(lower(p.contractAddress));
    minedReceipt(d.receipt);
    assert.equal(lower(d.receipt.fromAddress),lower(w.actors.owner));
    assert.equal(d.receipt.method,"CONSTRUCTOR");
    assert.equal(d.receipt.methodSelector,"CREATE");
    assert.equal(d.receipt.toAddress,null);
    assert.equal(p.cases.length,executionSteps(plan,i,w.through).length);
    let previous={ownerBalance:"0",recipientBalance:"0",attackerBalance:"0",
      totalSupply:"0",attackerAllowance:"0"};
    for(let j=0;j<p.cases.length;j++){
      const row=p.cases[j],e=expectedSteps[j];
      assert.equal(row.id,e[0]);assert.equal(row.execution,e[1]);
      assert.equal(row.signature,e[2]);
      assert.deepEqual(row.before,previous,"LEDGER_NOT_CONTIGUOUS");
      const [owner,recipient,attacker,total,allowance]=[
        row.before.ownerBalance,row.before.recipientBalance,
        row.before.attackerBalance,row.before.totalSupply,row.before.attackerAllowance].map(BigInt);
      const after=row.after;
      assert.equal(BigInt(after.ownerBalance),owner+e[3],"OWNER_DELTA_FORGED");
      assert.equal(BigInt(after.recipientBalance),recipient+e[4],"RECIPIENT_DELTA_FORGED");
      assert.equal(BigInt(after.totalSupply),total+e[5],"SUPPLY_DELTA_FORGED");
      assert.equal(BigInt(after.attackerBalance),attacker,"ATTACKER_BALANCE_CHANGED");
      assert.equal(BigInt(after.attackerAllowance),allowance,"UNAUTHORIZED_ALLOWANCE_CHANGE");
      assert(BigInt(after.ownerBalance)>=0n&&BigInt(after.recipientBalance)>=0n);
      assert.equal(row.before.attackerAllowance,"0");
      if(e[1]==="MINED"){
        minedReceipt(row.receipt);
        assert.equal(row.transactionMined,true);
        assert.equal(lower(row.receipt.toAddress),lower(p.contractAddress));
        assert.equal(lower(row.receipt.fromAddress),lower(w.actors.owner));
        assert.equal(row.receipt.method,e[2]);
        assert(row.receipt.methodSelector!=="CREATE");
        assert(row.receipt.methodSelector.startsWith("0x"));
        assert.equal(row.receipt.event?.name,"Transfer");
        const expectedFrom=j===0?ZERO:w.actors.owner;
        const expectedTo=j===0?w.actors.owner:w.actors.recipient;
        const expectedAmount=j===0?"100":j===2?"25":j===4?"0":"10";
        assert.equal(lower(row.receipt.event.from),lower(expectedFrom),"TRANSFER_FROM_FORGED");
        assert.equal(lower(row.receipt.event.to),lower(expectedTo),"TRANSFER_TO_FORGED");
        assert.equal(row.receipt.event.amount,expectedAmount,"TRANSFER_AMOUNT_FORGED");
        assert.equal(row.simulation,null);
      }else{
        assert.equal(row.transactionMined,false);
        assert.equal(row.receipt,null);
        assert(UNMINED_RESULTS.includes(row.simulation));
        assert.equal(row.statePreserved,true);
        assert.deepEqual(row.before,row.after);
      }
      previous=row.after;
    }
    assert.deepEqual(p.finalState,previous);
    assert.equal(p.finalState.attackerBalance,"0");
    assert.equal(p.finalState.totalSupply,"100");
    assert.equal(p.finalState.attackerAllowance,"0");
  }
  assert.equal(hashes.size,w.minedReceiptCount);
  return {schemaVersion:"OECL_GENERIC_BALANCE_INDEPENDENT_REVIEW_V1",
    planSha256:plan.planSha256,witnessSha256:digest(w),
    sourceGraphSha256:plan.sourceGraphSha256,
    checkedMinedLocalReceipts:w.minedReceiptCount,checkedUnminedSimulations:w.unminedNegativeCount,
    checkedBalanceConservation:true,checkedTokenSupply:true,
    scientificVerdict:"INCONCLUSIVE",compatibilityVerdict:"NOT_EVALUATED",
    candidateAdmission:"NOT_ADMITTED",
    limitations:[
      "A fresh runner recompiled the fixture bytecode and verified plan identity.",
      "Archived receipts and state deltas were independently recomputed, but terminated Hardhat blocks could not be re-queried.",
      "Transfer approvals and failure simulations are fixture-scoped; this is not cross-contract composability."
    ]};
}
function reviewFiles(archivedDir,freshDir){
  const read=(dir,n)=>JSON.parse(fs.readFileSync(path.join(dir,n),"utf8"));
  const plan=read(archivedDir,"generic-balance-plan.json");
  const regenerated=read(freshDir,"generic-balance-plan.json");
  assert.deepEqual(plan,regenerated,"FRESH_COMPILER_ABI_AST_FIXTURE_PLAN_MISMATCH");
  const result=independentlyReview(plan,read(archivedDir,"generic-balance-witness.json"));
  fs.mkdirSync(freshDir,{recursive:true});
  fs.writeFileSync(path.join(freshDir,"generic-balance-independent-review.json"),
    JSON.stringify(result,null,2)+"\n");
  return result;
}
/**
 * The caller must pin the finish bytes from a controlled local execution,
 * outside the imported package. A package-supplied digest grants no trust.
 */
function overBalanceClaim(hypothesisId){
  assert.match(hypothesisId,/^[a-f0-9]{64}$/);
  return `generic-balance:over-balance-success:${hypothesisId}`;
}

function operationClaim(step,hypothesisId){
  if(step==="OVER_BALANCE")return overBalanceClaim(hypothesisId);
  assert.equal(step,"NO_ALLOWANCE_FROM","RETEST_BINDING_NOT_SUPPORTED");
  return `generic-balance:no-allowance-success:${hypothesisId}`;
}

function verifyUnminedCall(call,step,witness){
  const {utils}=require("../integrations/secure-evm-toolchain/node_modules/ethers");
  const {owner,recipient,attacker}=witness.actors;
  let args;
  switch(step.id){
    case "NO_ALLOWANCE_FROM":
      assert.equal(call.from.toLowerCase(),attacker.toLowerCase());
      assert(BigInt(step.before.attackerAllowance)<BigInt(POLICY.negative));
      args=[owner,recipient,POLICY.negative];
      break;
    case "OVER_BALANCE":
      assert(BigInt(step.before.ownerBalance)<BigInt(POLICY.over));
      args=[recipient,POLICY.over];
      break;
    case "ZERO_RECIPIENT":
      assert(BigInt(step.before.ownerBalance)>=BigInt(POLICY.negative));
      args=[ZERO,POLICY.negative];
      break;
    default: throw Error("UNREVIEWED_UNMINED_CONTROL");
  }
  const abi=new utils.Interface([`function ${step.signature}`]);
  assert.equal(lower(call.data),lower(abi.encodeFunctionData(step.signature,args)),
    "UNMINED_CALLDATA_DIFFERS_FROM_PLAN");
  assert.equal(call.gasLimit,POLICY.maxGasPerTransaction,"UNMINED_GAS_LIMIT_DIFFERS_FROM_POLICY");
}

function observationVerifier(archivedDir, freshDir, trustedFinishSha256, binding){
  const read=name=>fs.readFileSync(path.join(archivedDir,"generic-balance-"+name+".json"));
  const finishBytes=read("acquisition-finish");
  assert.match(trustedFinishSha256,/^[a-f0-9]{64}$/);
  assert.equal(sha256(finishBytes),trustedFinishSha256,"UNTRUSTED_ACQUISITION_FINISH");
  const finish=JSON.parse(finishBytes);
  const startBytes=read("acquisition-start"),witnessBytes=read("witness");
  assert.equal(sha256(startBytes),finish.startSha256,"ACQUISITION_START_CHANGED");
  assert.equal(sha256(witnessBytes),finish.witnessSha256,"ACQUISITION_WITNESS_CHANGED");
  const start=JSON.parse(startBytes), witness=JSON.parse(witnessBytes);
  const plan=JSON.parse(read("plan"));
  assert.deepEqual(plan,JSON.parse(fs.readFileSync(path.join(freshDir,"generic-balance-plan.json"))));
  independentlyReview(plan,witness);
  assert.equal(start.schemaVersion,"OECL_GENERIC_BALANCE_ACQUISITION_V1");
  assert.match(start.acquisition,/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
  assert.equal(start.chainId,witness.chainId);
  assert.equal(start.through,witness.through);
  if(witness.through!==undefined)assert.equal(witness.through,binding.step,"WRONG_EXECUTED_CONTROL");
  assert.equal(start.planSha256,plan.planSha256);
  assert.match(finish.genesis,/^0x[a-f0-9]{64}$/i);
  const calls=new Map();
  for(const call of finish.calls){
    const key=JSON.stringify([call.participant,call.step]);
    assert(!calls.has(key),"DUPLICATE_CALL_POSITION");
    calls.set(key,call);
  }
  for(const participant of witness.participants){
    let precedingReceipt=witness.deployments.find(d=>d.id===participant.id).receipt;
    for(const step of participant.cases){
      if(step.transactionMined){
        precedingReceipt=step.receipt;
        continue;
      }
      const call=calls.get(JSON.stringify([participant.id,step.id]));
      assert(call,"MISSING_CALL_CONTEXT");
      assert.equal(lower(call.to),lower(participant.contractAddress));
      assert.equal(lower(call.from),lower(witness.actors[step.caller.toLowerCase()]));
      assert.match(call.blockHash,/^0x[a-f0-9]{64}$/i);
      assert.equal(call.blockNumber,precedingReceipt.blockNumber);
      assert.equal(lower(call.blockHash),lower(precedingReceipt.blockHash));
      assert.match(call.data,/^0x[0-9a-f]{8,}$/i);
      assert.equal(call.result,step.simulation);
      if(call.result==="ETH_CALL_REVERT"){
        assert.equal(call.revertCode,"CALL_EXCEPTION");
        assert.equal(call.returnValue,undefined);
      }else{
        assert.equal(call.revertCode,undefined);
        assert.equal(call.returnValue,call.result==="ETH_CALL_RETURN_TRUE");
      }
      verifyUnminedCall(call,step,witness);
    }
  }
  assert.equal(calls.size,witness.unminedNegativeCount);
  const participant=witness.participants.find(p=>p.id===binding.participant);
  const step=participant?.cases.find(s=>s.id===binding.step);
  assert(step,"UNKNOWN_OBSERVATION_POSITION");
  const scope=JSON.stringify([
    "GENERIC_BALANCE_LOCAL_FIXTURE_V1",plan.planSha256,binding.participant,binding.step
  ]);
  assert.equal(binding.scope,scope,"WRONG_OBSERVATION_SCOPE");
  const selected=plan.selected.find(p=>p.id===binding.participant);
  const expectedClaim=binding.claim.startsWith("generic-balance:")
    ? operationClaim(binding.step,selected.hypothesisId) : selected.hypothesisId;
  assert.equal(binding.claim,expectedClaim,"WRONG_OBSERVATION_CLAIM");
  const claim=binding.claim;
  const position=JSON.stringify([binding.participant,binding.step,step.transactionMined?"receipt":"eth_call"]);
  return match=>match.knowledgeId===claim&&
    match.targetEvidenceIds?.length===1&&match.targetEvidenceIds[0]===scope
    ? {acquisition:start.acquisition,position,scope}
    : null;
}

if(require.main===module){
  const [archived,fresh]=process.argv.slice(2);
  assert(archived&&fresh,"USAGE: <archived-dir> <fresh-dir>");
  const result=reviewFiles(path.resolve(archived),path.resolve(fresh));
  console.log("OECL_GENERIC_BALANCE_INDEPENDENT_REVIEW_PASS",JSON.stringify(result));
}
module.exports={independentlyReview,reviewFiles,observationVerifier,overBalanceClaim,operationClaim};
