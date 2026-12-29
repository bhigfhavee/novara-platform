import {describe,it,expect} from "vitest";
import {generationStatus} from "./request-status";
describe("read-only generation status",()=>{
  it("reports missing and pending reservations without initiating generation",()=>{
    expect(generationStatus(null)).toEqual({status:404,body:{error:"request_not_found"}});
    expect(generationStatus("reserved")).toEqual({status:202,body:{status:"request_already_in_progress"}});
  });
  it("requires a persisted assistant message before reporting success",()=>{
    expect(generationStatus("committed",true)).toEqual({status:200,body:{status:"response_saved"}});
    expect(generationStatus("committed",false).status).toBe(503);
  });
  it("never reports uncertain or terminal reservations as success",()=>{
    expect(generationStatus("reconciliation_required").status).toBe(409);
    expect(generationStatus("released").status).toBe(409);
    expect(generationStatus("expired").status).toBe(409);
  });
});
