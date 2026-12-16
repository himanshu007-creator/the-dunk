/**
 * Fires one dunk the same way the Apparatus page does, for local end-to-end
 * checks without a browser.
 * `pnpm fire-dunk [biscuitId] [teaTempC] [seconds] [depthMm]`
 */
import { randomUUID } from "node:crypto";
import { inngest } from "../src/inngest/client";
import { dunkRequested } from "../src/inngest/events";

async function main() {
  const [biscuitId = "digestive", temp = "82", seconds = "3", depth = "8"] =
    process.argv.slice(2);
  const dunkId = `dunk_${randomUUID().slice(0, 12)}`;
  await inngest.send(
    dunkRequested.create({
      dunkId,
      dunkerId: "dunker_cli",
      biscuitId,
      teaTempC: Number(temp),
      requestedSeconds: Number(seconds),
      requestedDepthMm: Number(depth),
      dunkerName: "the command line",
    })
  );
  console.log(dunkId);
}

void main();
