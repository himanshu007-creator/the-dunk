import { assayPanel } from "./assay-panel";
import { capillaryService } from "./capillary-service";
import { coroner } from "./coroner";
import { crumbLedger } from "./crumb-ledger";
import { dunk } from "./dunk";
import { registrar } from "./registrar";
import { riskPreview } from "./risk-preview";
import { theKettle } from "./the-kettle";

/** Every function the Apparatus serves. */
export const functions = [
  dunk,              // Days 1, 2, 4, 5, 6, 9, 10, 12
  capillaryService,  // Day 3  — step.invoke target, retries: 10
  theKettle,         // Day 7  — throttle
  riskPreview,       // Day 8  — debounce
  assayPanel,        // Day 9  — fan-out target
  crumbLedger,       // Day 11 — batchEvents
  registrar,         // every ruling, including the ones that lost the race
  coroner,           // the only thing that can end a run without a verdict
];

export { assayPanel, capillaryService, coroner, crumbLedger, dunk, registrar, riskPreview, theKettle };
