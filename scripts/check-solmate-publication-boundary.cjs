"use strict";
// Narrow publication-boundary control, not a legal determination or a
// complete detector of copyrightable material or arbitrary encodings.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {execFileSync}=require("node:child_process");
const root=path.resolve(__dirname,"..");
const forbidden=new Set(["sourcecode","rawsource","sourcetext","sourcecontent","sources","sourcefiles","solidity","bytecode","deployedbytecode","creationcode","initcode","object","ast","compilerinput","compileroutput","buildinfo","metadata","content","data","calldata","transactiondata","binary","base64"]);
function inspect(value,depth=0){
 assert(depth<=64,"EVIDENCE_DEPTH_LIMIT");
 if(typeof value==="string"){
  assert(value.length<=512,"EVIDENCE_STRING_TOO_LONG");
  assert(!/pragma\s+solidity|SPDX-License-Identifier\s*:|\bcontract\s+\w+\s+(?:is\b|\{)|\bfunction\s+\w+\s*\([^)]*\)\s*(?:public|external|internal|private|\{)/i.test(value),"SOLIDITY_SOURCE_PAYLOAD");
  assert(!/^(?:0x)?[0-9a-f]{129,}$/i.test(value),"LONG_HEX_PAYLOAD");
  assert(!/^[A-Za-z0-9+/=_-]{257,}$/.test(value),"ENCODED_PAYLOAD");
 }else if(Array.isArray(value)){
  for(const entry of value)inspect(entry,depth+1);
 }else if(value&&typeof value==="object"){
  for(const [key,entry] of Object.entries(value)){
   assert(!forbidden.has(key.toLowerCase().replace(/[_-]/g,"")),"FORBIDDEN_EVIDENCE_FIELD:"+key);
   if(key==="source")assert(["OZ_4_9_6","SOLMATE_COMMIT_PINNED"].includes(entry),"UNEXPECTED_SOURCE_FIELD");
   inspect(key,depth+1);
   inspect(entry,depth+1);
  }
 }
}
function artifacts(directory,names){
 assert(names.length&&new Set(names).size===names.length,"EVIDENCE_ALLOWLIST_REQUIRED");
 assert(names.every(n=>/^[a-z0-9-]+\.json$/.test(n)),"BAD_EVIDENCE_ALLOWLIST");
 assert(fs.lstatSync(directory).isDirectory()&&!fs.lstatSync(directory).isSymbolicLink(),"UNSAFE_EVIDENCE_DIRECTORY");
 const found=fs.readdirSync(directory);
 assert(found.length>0,"EMPTY_EVIDENCE_DIRECTORY");
 for(const name of found){
  assert(names.includes(name),"UNREVIEWED_EVIDENCE_FILE:"+name);
  const file=path.join(directory,name),stat=fs.lstatSync(file);
  assert(stat.isFile()&&!stat.isSymbolicLink()&&stat.nlink===1&&stat.size<=2*1024*1024,"UNSAFE_EVIDENCE_FILE:"+name);
  const value=JSON.parse(fs.readFileSync(file,"utf8"));
  assert(value&&typeof value==="object"&&!Array.isArray(value)&&typeof value.schemaVersion==="string","UNRECOGNIZED_EVIDENCE_SCHEMA:"+name);
  inspect(value);
 }
 console.log("OECL_SOLMATE_REPORT_PUBLICATION_BOUNDARY_PASS",JSON.stringify({directory,files:found.sort(),rawSourceOrObjectCodeDetected:false,legalReviewCompleted:false}));
}
function repository(){
 const fixture=fs.readFileSync(path.join(root,"research-fixtures/solmate/OECL_SolmateVaultResearch.sol"),"utf8");
 assert(fixture.startsWith("// SPDX-License-Identifier: AGPL-3.0-only\n"),"FIXTURE_LICENSE_MISSING");
 assert(fixture.includes("is SolmateERC4626"),"FIXTURE_PROVENANCE_MISSING");
 assert(fs.readFileSync(path.join(root,"research-fixtures/solmate/COPYING"),"utf8").startsWith("GNU AFFERO GENERAL PUBLIC LICENSE\nVersion 3"),"AGPL_TEXT_MISSING");
 assert(fs.readFileSync(path.join(root,"LICENSE"),"utf8").startsWith("MIT License"),"CORE_LICENSE_CHANGED");
 for(const rel of ["package.json","web/package.json"]){
  const pkg=JSON.parse(fs.readFileSync(path.join(root,rel),"utf8"));
  for(const group of ["dependencies","devDependencies","optionalDependencies","peerDependencies"]){
   for(const [name,value] of Object.entries(pkg[group]||{}))
    assert(!/solmate/i.test(name+" "+value),"SOLMATE_PACKAGE_DEPENDENCY:"+rel);
  }
 }
 const tracked=execFileSync("git",["ls-files","-z","--","web/src"],{cwd:root,encoding:"utf8",maxBuffer:10*1024*1024}).split("\0").filter(Boolean);
 assert(tracked.length>0,"WEB_SOURCE_NOT_CHECKED");
 for(const rel of tracked){
  assert(!/\.sol$/i.test(rel),"SOLIDITY_IN_WEB_SOURCE:"+rel);
  if(!/\.[cm]?[jt]sx?$/.test(rel))continue;
  const source=fs.readFileSync(path.join(root,rel),"utf8");
  assert(!/SolmateCrossVaultProtocol|VaultDonationCounterexample|SourceBoundExperimentProposalPlanner|run-solmate-cross-vault-evm|run-vault-donation-counterexample|run-auto-counterexample-proposal|replay-auto-counterexample-second-evm|research-fixtures\/solmate|solmate\/src\/|(?:from\s*|require\s*\(\s*|import\s*\(\s*)["']solmate(?:\/|["'])/.test(source),"SOLMATE_EXPERIMENT_IN_WEB_SOURCE:"+rel);
 }
 console.log("OECL_SOLMATE_REPOSITORY_BOUNDARY_PASS",JSON.stringify({webTrackedPaths:tracked.length,rootLicense:"MIT",combinedFixtureLicense:"AGPL-3.0-only",staticImportCheckOnly:true,legalReviewCompleted:false}));
}
function selfTest(){
 const clean={schemaVersion:"TEST_V1",source:"SOLMATE_COMMIT_PINNED",vaultBytecodeSha256:"a".repeat(64),methodSelector:"CREATE"};
 inspect(clean);
 for(const bad of [{sourceCode:"pragma solidity ^0.8.20;"},{x:"contract X is Y {"},{x:"0x"+"ab".repeat(100)},{x:"A".repeat(300)},{bytecode:"abcd"},{source:"other"},{x:{compiler_input:{}}}]){
  assert.throws(()=>inspect(bad));
 }
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"oecl-public-report-"));
 try{
  fs.writeFileSync(path.join(dir,"report.json"),JSON.stringify(clean));
  artifacts(dir,["report.json"]);
  fs.writeFileSync(path.join(dir,"unexpected.sol"),"contract X {}");
  assert.throws(()=>artifacts(dir,["report.json"]));
  fs.unlinkSync(path.join(dir,"unexpected.sol"));
  fs.unlinkSync(path.join(dir,"report.json"));
  fs.symlinkSync(__filename,path.join(dir,"report.json"));
  assert.throws(()=>artifacts(dir,["report.json"]));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
 console.log("OECL_SOLMATE_PUBLICATION_BOUNDARY_NEGATIVE_CONTROLS_PASS");
}
const [mode,directory,...names]=process.argv.slice(2);
if(mode==="--self-test")selfTest();
else if(mode==="--repo")repository();
else if(mode==="--artifacts"&&directory)artifacts(directory,names);
else throw Error("USAGE: --self-test | --repo | --artifacts DIRECTORY ALLOWED_JSON_NAMES...");
