import { beforeEach, describe, expect, it, vi } from "vitest";
import { renameIntelligentConversation, deleteIntelligentConversation } from "./actions";

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), user: vi.fn(), redirect: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/supabase/auth", () => ({ getAuthenticatedUser: mocks.user }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
function input(title = "Research", conversationId = id) {
  const form = new FormData();
  form.set("conversationId", conversationId);
  form.set("title", title);
  return form;
}
function database(result: {data: {id:string} | null; error: unknown}) {
  const query = {delete: vi.fn(), update: vi.fn(), eq: vi.fn(), select: vi.fn(), maybeSingle: vi.fn().mockResolvedValue(result)};
  query.delete.mockReturnValue(query);
  query.update.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.select.mockReturnValue(query);
  mocks.createClient.mockResolvedValue({from: vi.fn().mockReturnValue(query)});
  return query;
}

describe("rename Intelligent conversation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redirect.mockImplementation((path: string) => { throw new Error("REDIRECT:" + path); });
    mocks.user.mockResolvedValue({id:"owner",email:null});
  });
  it("rejects invalid identifiers before database access", async () => {
    await expect(renameIntelligentConversation(input("Title","../account"))).rejects.toThrow("REDIRECT:/app/intelligent?error=rename");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("requires an authenticated user", async () => {
    const query = database({data:{id},error:null});
    mocks.user.mockResolvedValue(null);
    await expect(renameIntelligentConversation(input())).rejects.toThrow("REDIRECT:/login");
    expect(query.update).not.toHaveBeenCalled();
  });
  it("updates only the authenticated user's selected conversation", async () => {
    const query = database({data:{id},error:null});
    await expect(renameIntelligentConversation(input("  My work  "))).rejects.toThrow("REDIRECT:/app/intelligent/" + id);
    expect(query.update).toHaveBeenCalledWith({title:"My work"});
    expect(query.eq).toHaveBeenCalledWith("id",id);
    expect(query.eq).toHaveBeenCalledWith("owner_id","owner");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/app/intelligent","layout");
  });
  it("does not claim a rename when no owned row exists", async () => {
    database({data:null,error:null});
    await expect(renameIntelligentConversation(input())).rejects.toThrow("?error=rename-failed");
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

describe("delete conversation",()=>{
 beforeEach(()=>{vi.clearAllMocks();mocks.redirect.mockImplementation((path:string)=>{throw new Error("REDIRECT:"+path)});mocks.user.mockResolvedValue({id:"owner"});});
 it("requires confirmation",async()=>{await expect(deleteIntelligentConversation(input())).rejects.toThrow("delete-confirmation");expect(mocks.createClient).not.toHaveBeenCalled()});
 it("deletes only the owned conversation",async()=>{const q=database({data:{id},error:null});const f=input();f.set("confirmDelete","yes");await expect(deleteIntelligentConversation(f)).rejects.toThrow("REDIRECT:/app/intelligent");expect(q.delete).toHaveBeenCalled();expect(q.eq).toHaveBeenCalledWith("owner_id","owner")});
 it("reports active generation",async()=>{database({data:null,error:{message:"conversation_generation_active"}});const f=input();f.set("confirmDelete","yes");await expect(deleteIntelligentConversation(f)).rejects.toThrow("delete-active")});
});
