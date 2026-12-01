import { createHash } from "node:crypto";

type Hex = `0x${string}`;
export type LocalRpc = (method: string, params: readonly unknown[]) => Promise<unknown>;
export interface ObservationPlan {
    claim: string;
    scope: string;
    revision: string;
    chainId: Hex;
    contract: Hex;
    codeSha256: string;
    from: Hex;
    transactionData: Hex;
    measurementData: Hex;
    expectedBefore: Hex;
    expectedAfter: Hex;
}

interface Block {
    number: Hex;
    hash: Hex;
    parentHash: Hex;
    transactions: Hex[];
}
interface Transaction {
    hash: Hex;
    blockHash: Hex;
    from: Hex;
    to: Hex;
    input: Hex;
}
interface Receipt {
    transactionHash: Hex;
    blockNumber: Hex;
    blockHash: Hex;
    status: Hex;
}

export interface SupervisedCapture {
    planSha256: string;
    before: Block;
    after: Block;
    transaction: Transaction;
    receipt: Receipt;
    beforeValue: Hex;
    afterValue: Hex;
}

const sha256 = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");
const planHash = (plan: ObservationPlan) => sha256(JSON.stringify(plan));
const same = (left: string, right: string) => left.toLowerCase() === right.toLowerCase();
const word = (value: unknown): value is Hex => typeof value === "string" && /^0x[0-9a-f]{64}$/i.test(value);

async function measure(rpc: LocalRpc, plan: ObservationPlan, block: Block): Promise<Hex> {
    const code = await rpc("eth_getCode", [plan.contract, block.number]);
    if (typeof code !== "string" || !/^0x(?:[a-f0-9]{2})+$/i.test(code) ||
        sha256(Buffer.from(code.slice(2), "hex")) !== plan.codeSha256) throw new Error("OECL_OBSERVATION_CODE");
    const value = await rpc("eth_call", [
        { from: plan.from, to: plan.contract, data: plan.measurementData }, block.number
    ]);
    if (!word(value)) throw new Error("OECL_OBSERVATION_MEASUREMENT");
    return value;
}

// The RPC must be an operator-controlled, isolated local chain. Its state and
// receipts are the trust boundary. A fixture's stdout is never a witness here.
export async function captureObservation(
    rpc: LocalRpc, input: Readonly<ObservationPlan>, execute: () => Promise<Hex>
): Promise<SupervisedCapture> {
    const plan = structuredClone(input);
    const planSha256 = planHash(plan);
    if (await rpc("eth_chainId", []) !== plan.chainId) throw new Error("OECL_OBSERVATION_CHAIN");
    const before = await rpc("eth_getBlockByNumber", ["latest", false]) as Block;
    const beforeValue = await measure(rpc, plan, before);
    if (!word(plan.expectedBefore) || !word(plan.expectedAfter) ||
        !same(beforeValue, plan.expectedBefore)) throw new Error("OECL_OBSERVATION_PRECONDITION");
    const hash = await execute();
    const receipt = await rpc("eth_getTransactionReceipt", [hash]) as Receipt;
    const transaction = await rpc("eth_getTransactionByHash", [hash]) as Transaction;
    if (!receipt || !transaction) throw new Error("OECL_OBSERVATION_RECEIPT");
    const after = await rpc("eth_getBlockByNumber", [receipt.blockNumber, false]) as Block;
    const afterValue = await measure(rpc, plan, after);
    return { planSha256, before, after, transaction, receipt, beforeValue, afterValue };
}

export async function verifyCapture(
    rpc: LocalRpc, plan: Readonly<ObservationPlan>, trustedPlanSha256: string, capture: SupervisedCapture
): Promise<"SUPPORT" | "CHALLENGE" | "INCONCLUSIVE"> {
    try {
        if (planHash(plan) !== trustedPlanSha256 || capture.planSha256 !== trustedPlanSha256 ||
            await rpc("eth_chainId", []) !== plan.chainId) return "INCONCLUSIVE";
        const before = await rpc("eth_getBlockByNumber", [capture.before.number, false]) as Block;
        const after = await rpc("eth_getBlockByNumber", [capture.after.number, false]) as Block;
        const receipt = await rpc("eth_getTransactionReceipt", [capture.transaction.hash]) as Receipt;
        const transaction = await rpc("eth_getTransactionByHash", [capture.transaction.hash]) as Transaction;
        if (before.hash !== capture.before.hash || after.hash !== capture.after.hash ||
            after.parentHash !== before.hash || after.transactions.length !== 1 ||
            after.transactions[0] !== transaction.hash || transaction.blockHash !== after.hash ||
            receipt.blockHash !== after.hash || receipt.blockNumber !== after.number ||
            receipt.transactionHash !== transaction.hash || receipt.status !== "0x1" ||
            capture.after.parentHash !== before.hash || capture.after.transactions.length !== 1 ||
            capture.after.transactions[0] !== transaction.hash ||
            capture.receipt.transactionHash !== receipt.transactionHash ||
            capture.receipt.blockNumber !== receipt.blockNumber ||
            capture.receipt.blockHash !== receipt.blockHash || capture.receipt.status !== receipt.status ||
            capture.transaction.blockHash !== transaction.blockHash ||
            !same(capture.transaction.from, transaction.from) ||
            !same(capture.transaction.to, transaction.to) ||
            !same(capture.transaction.input, transaction.input) ||
            !same(transaction.from, plan.from) || !same(transaction.to, plan.contract) ||
            !same(transaction.input, plan.transactionData)) return "INCONCLUSIVE";
        const beforeValue = await measure(rpc, plan, before);
        const afterValue = await measure(rpc, plan, after);
        if (!word(plan.expectedAfter) || !same(beforeValue, plan.expectedBefore) ||
            !same(beforeValue, capture.beforeValue) || !same(afterValue, capture.afterValue)) return "INCONCLUSIVE";
        return same(afterValue, plan.expectedAfter) ? "SUPPORT" : "CHALLENGE";
    } catch {
        return "INCONCLUSIVE";
    }
}
