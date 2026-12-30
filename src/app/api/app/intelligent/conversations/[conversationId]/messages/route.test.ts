import {describe,it,expect,vi,beforeEach} from "vitest";
const mocks=vi.hoisted(()=>({
  user:vi.fn(), client:vi.fn(), admin:vi.fn(),
  generate:vi.fn(), reserve:vi.fn(), search:vi.fn(),
}));
vi.mock("@/lib/supabase/server",()=>({createClient:mocks.client}));
vi.mock("@/lib/supabase/auth",()=>({getAuthenticatedUser:mocks.user}));
vi.mock("@/lib/supabase/admin",()=>({createAdminClient:mocks.admin}));
vi.mock("@/lib/ai/openai",()=>({generateWithOpenAI:mocks.generate}));
vi.mock("@/lib/ai/cloudflare-workers-ai",()=>({generateWithCloudflareWorkersAI:mocks.generate}));
vi.mock("@/lib/ai/usage-ledger",()=>({getIntelligentUsageLedger:mocks.reserve,IntelligentUsageLedgerError:class extends Error{}}));
import {GET} from "./route";
const conversationId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const key="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const context={params:Promise.resolve({conversationId})};
const request=()=>new Request("https://example.invalid/api/status",{headers:{"Idempotency-Key":key}});
function query(data:unknown){
  const builder={select:vi.fn(),eq:vi.fn(),maybeSingle:vi.fn().mockResolvedValue({data,error:null})};
  builder.select.mockReturnValue(builder);builder.eq.mockReturnValue(builder);return builder;
}
beforeEach(()=>{vi.clearAllMocks();mocks.user.mockResolvedValue({id:"synthetic-owner"});});
describe("GET generation status",()=>{
 it("requires verified authentication before a ledger lookup",async()=>{
   mocks.client.mockResolvedValue({});mocks.user.mockResolvedValue(null);
   const result=await GET(request(),context);
   expect(result.status).toBe(401);expect(mocks.admin).not.toHaveBeenCalled();
 });
 it("requires an RLS-visible conversation before using the service client",async()=>{
   mocks.client.mockResolvedValue({from:()=>query(null)});
   expect((await GET(request(),context)).status).toBe(404);
   expect(mocks.admin).not.toHaveBeenCalled();
 });
 it("scopes the read-only ledger lookup to the authenticated owner, conversation and key",async()=>{
   const ledger=query({id:"reservation",status:"reserved",expires_at:new Date(Date.now()+120000).toISOString()});
   mocks.client.mockResolvedValue({from:()=>query({id:conversationId})});
   mocks.admin.mockResolvedValue({from:()=>ledger});
   const result=await GET(request(),context);
   expect(result.status).toBe(202);
   expect(ledger.select).toHaveBeenCalledWith("id,status,expires_at");
   expect(ledger.eq).toHaveBeenCalledWith("owner_id","synthetic-owner");
   expect(ledger.eq).toHaveBeenCalledWith("conversation_id",conversationId);
   expect(ledger.eq).toHaveBeenCalledWith("idempotency_key",key);
   expect(result.headers.get("Cache-Control")).toBe("no-store");
   expect(mocks.generate).not.toHaveBeenCalled();expect(mocks.reserve).not.toHaveBeenCalled();
 });
 it("reports expired reservations without claiming completion or invoking generation",async()=>{
   mocks.client.mockResolvedValue({from:()=>query({id:conversationId})});
   mocks.admin.mockResolvedValue({from:()=>query({id:"reservation",status:"reserved",expires_at:new Date(Date.now()-1000).toISOString()})});
   const result=await GET(request(),context);
   expect(result.status).toBe(409);
   expect(await result.json()).toEqual({error:"request_deadline_elapsed"});
   expect(mocks.generate).not.toHaveBeenCalled();expect(mocks.reserve).not.toHaveBeenCalled();
 });
 it("reports committed status only after the saved assistant message is visible",async()=>{
   const message=query({id:"saved-message"});
   mocks.client.mockResolvedValue({from:(table:string)=>table==="intelligent_messages"?message:query({id:conversationId})});
   mocks.admin.mockResolvedValue({from:()=>query({id:"reservation",status:"committed"})});
   const result=await GET(request(),context);
   expect(result.status).toBe(200);expect(await result.json()).toEqual({status:"response_saved"});
   expect(message.eq).toHaveBeenCalledWith("owner_id","synthetic-owner");
   expect(message.eq).toHaveBeenCalledWith("usage_reservation_id","reservation");
   expect(mocks.generate).not.toHaveBeenCalled();expect(mocks.reserve).not.toHaveBeenCalled();
 });
});
