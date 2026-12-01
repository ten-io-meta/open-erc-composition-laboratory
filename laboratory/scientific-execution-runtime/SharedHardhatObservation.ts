import { createHash, randomUUID } from "node:crypto";
import { captureObservation, verifyCapture, type LocalRpc, type ObservationPlan } from "./SupervisedObservation.js";

type TransactionHash = `0x${string}`;

export function localHardhatRpc(port: number): LocalRpc {
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("OECL_LOCAL_RPC_PORT");
    let id = 0;
    return async (method, params) => {
        const requestId = ++id;
        const response = await fetch(`http://127.0.0.1:${port}/`, {
            method: "POST",
            redirect: "error",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ jsonrpc: "2.0", id: requestId, method, params }),
            signal: AbortSignal.timeout(10_000)
        });
        if (!response.ok) throw new Error("OECL_LOCAL_RPC_RESPONSE");
        const message = await response.json() as { id: number; result?: unknown; error?: unknown };
        if (message.id !== requestId || message.error || !("result" in message)) {
            throw new Error("OECL_LOCAL_RPC_RESPONSE");
        }
        return message.result;
    };
}

// The process and the observer must share the same operator-controlled, isolated
// node. The verified parent block and transaction body establish which call ran.
export async function superviseHardhatCommand<T>(
    rpc: LocalRpc,
    task: Readonly<ObservationPlan>,
    trustedPlanSha256: string,
    execute: () => Promise<T>
) {
    const plan = structuredClone(task);
    if (createHash("sha256").update(JSON.stringify(plan)).digest("hex") !== trustedPlanSha256) {
        throw new Error("OECL_OBSERVATION_PLAN_MISMATCH");
    }
    const acquisitionId = randomUUID();
    let result: { value: T } | undefined;
    const capture = await captureObservation(rpc, plan, async () => {
        result = { value: await execute() };
        const latest = await rpc("eth_getBlockByNumber", ["latest", false]) as {
            transactions?: TransactionHash[];
        } | null;
        if (latest?.transactions?.length !== 1 || !/^0x[0-9a-f]{64}$/i.test(latest.transactions[0])) {
            throw new Error("OECL_OBSERVATION_TRANSACTION_REQUIRED");
        }
        return latest.transactions[0];
    });
    if (!result) throw new Error("OECL_OBSERVATION_EXECUTION_REQUIRED");
    const verdict = await verifyCapture(rpc, plan, trustedPlanSha256, capture);
    return {
        acquisitionId,
        plan,
        capture,
        result: result.value,
        // Interpreting a failed prediction as counterevidence belongs to the
        // scientific binding, where implication and relevance can be checked.
        verdict: verdict === "CHALLENGE" ? "PREDICTION_MISMATCH" as const : verdict
    };
}
