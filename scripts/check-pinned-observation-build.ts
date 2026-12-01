import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { buildObservationCode } from "../laboratory/scientific-execution-runtime/PinnedObservationBuild.js";
import { localHardhatRpc } from "../laboratory/scientific-execution-runtime/SharedHardhatObservation.js";

const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

async function main() {
    const [checkout, revision, port] = process.argv.slice(2);
    const require = createRequire(join(process.cwd(), "integrations/secure-evm-toolchain/package.json"));
    const solc = require("solc");
    const build = {
        compilerVersion: solc.version(), compilerSha256: sha(await readFile(require.resolve("solc/soljson.js"))),
        sources: ["contracts/ERC8060ReservableMock.sol", "contracts/IERC8060Reservable.sol"],
        entry: "contracts/ERC8060ReservableMock.sol", contract: "ERC8060ReservableMock", evmVersion: "paris" as const
    };
    const compiled = await buildObservationCode(checkout, revision, build);
    assert.deepEqual(await buildObservationCode(checkout, revision, build), compiled);
    await assert.rejects(buildObservationCode(checkout, revision, { ...build, sources: [build.entry] }), /COMPILATION/);
    await assert.rejects(buildObservationCode(checkout, revision, { ...build, compilerSha256: "wrong" }), /COMPILER_DIGEST/);

    const sources = Object.fromEntries(build.sources.map(path => [path, {
        content: execFileSync("git", ["show", revision + ":" + path], { cwd: checkout, encoding: "utf8" })
    }]));
    const out = JSON.parse(solc.compile(JSON.stringify({
        language: "Solidity", sources,
        settings: { evmVersion: "paris", optimizer: { enabled: false }, outputSelection: { "*": { "*": ["evm.bytecode"] } } }
    })));
    const creation = out.contracts[build.entry][build.contract].evm.bytecode.object;
    const rpc = localHardhatRpc(Number(port));
    const [from] = await rpc("eth_accounts", []) as string[];
    const transaction = await rpc("eth_sendTransaction", [{ from, data: "0x" + creation }]);
    const receipt = await rpc("eth_getTransactionReceipt", [transaction]) as {
        status: string; contractAddress: string; blockNumber: string
    };
    assert.equal(receipt.status, "0x1");
    assert.equal(sha(Buffer.from((await rpc("eth_getCode", [
        receipt.contractAddress, receipt.blockNumber
    ]) as string).slice(2), "hex")), compiled.runtimeSha256);
    assert.notEqual(sha(Buffer.alloc(0)), compiled.runtimeSha256);
    console.log(JSON.stringify({ revision, build, runtimeSha256: compiled.runtimeSha256, transaction,
        address: receipt.contractAddress, blockNumber: receipt.blockNumber }));
    console.log("PASS reproducible Git build and exact deployed runtime, missing dependency and wrong compiler rejected");
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
