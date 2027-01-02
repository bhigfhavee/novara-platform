import {describe,it,expect} from "vitest";
import {generationStatus} from "./request-status";
describe("read-only generation status",()=>{
  it("reports missing and pending reservations without initiating generation",()=>{
    expect(generationStatus(null)).toEqual({status:404,body:{error:"request_not_found"}});
    expect(generationStatus("reserved",false,"2026-12-29T12:02:00Z",Date.parse("2026-12-29T12:00:00Z"))).toEqual({status:202,body:{status:"request_already_in_progress"}});
  });
  it("matches the ledger deadline, including the exact boundary",()=>{
    const expiry="2026-12-29T12:02:00Z", deadline=Date.parse(expiry);
    expect(generationStatus("reserved",false,expiry,deadline-1).status).toBe(202);
    for(const now of [deadline,deadline+1]) expect(generationStatus("reserved",false,expiry,now)).toEqual({status:409,body:{error:"request_deadline_elapsed"}});
    expect(generationStatus("reserved",false,"invalid",deadline).status).toBe(503);
    expect(generationStatus("reserved",false,null,deadline).status).toBe(503);
    expect(generationStatus("committed",true,expiry,deadline+1)).toEqual({status:200,body:{status:"response_saved"}});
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
