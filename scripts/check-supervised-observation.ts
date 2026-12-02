import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";
import { captureObservation, verifyCapture, type LocalRpc, type ObservationPlan } from
    "../laboratory/scientific-execution-runtime/SupervisedObservation.js";

const sha = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const uint = (value: number) => "0x" + value.toString(16).padStart(64, "0") as `0x${string}`;

async function main() {
    const require = createRequire(join(process.cwd(), "package.json"));
    const { network } = require("hardhat");
    assert.equal(network.name, "hardhat");
    const rpc: LocalRpc = (method, params) => network.provider.send(method, [...params]);
    const solc = require("solc");
    const source = "pragma solidity 0.8.26; contract Measurement { uint public value; function set(uint x) external { value=x; } }";
    const compiled = JSON.parse(solc.compile(JSON.stringify({
        language: "Solidity", sources: { "Measurement.sol": { content: source } },
        settings: { evmVersion: "paris", outputSelection: { "*": { "*": ["evm.bytecode.object", "evm.methodIdentifiers"] } } }
    }))).contracts["Measurement.sol"].Measurement.evm;
    const [from] = await rpc("eth_accounts", []) as [`0x${string}`];
    const deployment = await rpc("eth_sendTransaction", [{ from, data: "0x" + compiled.bytecode.object }]);
    const { contractAddress } = await rpc("eth_getTransactionReceipt", [deployment]) as { contractAddress: `0x${string}` };
    const code = await rpc("eth_getCode", [contractAddress, "latest"]) as string;
    for (const [before, observed, expected, verdict] of [[0, 7, 7, "SUPPORT"], [7, 9, 8, "CHALLENGE"]] as const) {
        const plan: ObservationPlan = {
            claim: "Measurement.value equals the preregistered value", scope: "synthetic local fixture",
            revision: sha(source), chainId: await rpc("eth_chainId", []) as `0x${string}`,
            contract: contractAddress, codeSha256: sha(Buffer.from(code.slice(2), "hex")), from,
            transactionData: "0x" + compiled.methodIdentifiers["set(uint256)"] + uint(observed).slice(2) as `0x${string}`,
            measurementData: "0x" + compiled.methodIdentifiers["value()"] as `0x${string}`,
            expectedBefore: uint(before), expectedAfter: uint(expected)
        };
        const pinned = sha(JSON.stringify(plan));
        const acquisition = await captureObservation(rpc, plan, () =>
            rpc("eth_sendTransaction", [{ from, to: plan.contract, data: plan.transactionData }]) as Promise<`0x${string}`>
        );
        assert.equal(await verifyCapture(rpc, plan, pinned, acquisition), verdict);
        assert.equal(await verifyCapture(rpc, plan, pinned, { ...acquisition, afterValue: uint(13) }), "INCONCLUSIVE");
        assert.equal(await verifyCapture(rpc, { ...plan, scope: "other" }, pinned, acquisition), "INCONCLUSIVE");
        assert.equal(await verifyCapture(rpc, plan, pinned, {
            ...acquisition, receipt: { ...acquisition.receipt, status: "0x0" }
        }), "INCONCLUSIVE");
        console.log(JSON.stringify({ plan, acquisition, verdict }));
    }
    console.log("PASS support, challenge, manipulated measurement, wrong scope and receipt");
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
