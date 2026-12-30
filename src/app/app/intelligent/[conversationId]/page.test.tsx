import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import IntelligentConversationPage from "./page";
import { appendSources } from "@/lib/ai/web-search";

const mocks = vi.hoisted(() => ({createClient: vi.fn(), notFound: vi.fn()}));
vi.mock("@/lib/supabase/server", () => ({createClient: mocks.createClient}));
vi.mock("next/navigation", () => ({notFound: mocks.notFound}));
vi.mock("../actions", () => ({renameIntelligentConversation: vi.fn(), deleteIntelligentConversation: vi.fn()}));
vi.mock("./message-composer", () => ({IntelligentMessageComposer: () => <div>Message composer</div>}));
vi.mock("./copy-message", () => ({CopyMessage: () => <button>Copy</button>}));

const conversationId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const cursor = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const created_at = "2026-12-20T13:14:15.123456+00:00";
const message = {id:cursor,role:"assistant",content:"Previous reply",created_at};
function setup({anchor = message, older = true, owned = true}: {anchor?: typeof message | null; older?: boolean; owned?: boolean} = {}) {
  const conversation = {select:vi.fn(),eq:vi.fn(),maybeSingle:vi.fn().mockResolvedValue({data:owned?{id:conversationId,title:"Research"}:null,error:null})};
  conversation.select.mockReturnValue(conversation); conversation.eq.mockReturnValue(conversation);
  const anchorQuery = {select:vi.fn(),eq:vi.fn(),maybeSingle:vi.fn().mockResolvedValue({data:anchor,error:null})};
  anchorQuery.select.mockReturnValue(anchorQuery);anchorQuery.eq.mockReturnValue(anchorQuery);
  const history = {select:vi.fn(),eq:vi.fn(),or:vi.fn(),order:vi.fn(),limit:vi.fn().mockResolvedValue({data:[message],error:null})};
  history.select.mockReturnValue(history);history.eq.mockReturnValue(history);history.or.mockReturnValue(history);history.order.mockReturnValue(history);
  let messageQueries=0;
  const from=vi.fn((table:string)=>table==="intelligent_conversations"?conversation:older&&messageQueries++===0?anchorQuery:history);
  mocks.createClient.mockResolvedValue({from});
  return {anchorQuery,history,from};
}
function render(before?: string | string[]) {
  return IntelligentConversationPage({params:Promise.resolve({conversationId}),searchParams:Promise.resolve({before})});
}
describe("owned conversation history", () => {
  beforeEach(()=>{vi.clearAllMocks();mocks.notFound.mockImplementation(()=>{throw new Error("NOT_FOUND");});});
  it("scopes a valid older-page cursor to the owned conversation and hides the composer", async ()=>{
    const {anchorQuery,history}=setup();
    const markup=renderToStaticMarkup(await render(cursor));
    expect(anchorQuery.eq).toHaveBeenCalledWith("conversation_id",conversationId);
    expect(anchorQuery.eq).toHaveBeenCalledWith("id",cursor);
    expect(history.eq).toHaveBeenCalledWith("conversation_id",conversationId);
    expect(history.or).toHaveBeenCalledWith("created_at.lt."+created_at+",and(created_at.eq."+created_at+",id.lt."+cursor+")");
    expect(history.limit).toHaveBeenCalledWith(51);
    expect(markup).toContain("Previous reply");
    expect(markup).toContain("Back to latest messages");
    expect(markup).not.toContain("Message composer");
  });
  it("rejects a cursor not visible in the current conversation",async()=>{
    const {history}=setup({anchor:null});
    await expect(render(cursor)).rejects.toThrow("NOT_FOUND");
    expect(history.limit).not.toHaveBeenCalled();
  });
  it("rejects a cursor on an inaccessible conversation before querying messages",async()=>{
    const {from}=setup({owned:false});
    await expect(render(cursor)).rejects.toThrow("NOT_FOUND");
    expect(from).not.toHaveBeenCalledWith("intelligent_messages");
  });
  it("rejects malformed and repeated cursor parameters", async ()=>{
    const {history}=setup();
    await expect(render([cursor,cursor])).rejects.toThrow("NOT_FOUND");
    await expect(render("invalid")).rejects.toThrow("NOT_FOUND");
    expect(history.limit).not.toHaveBeenCalled();
  });
  it("keeps the composer on the latest page without a raw filter",async()=>{
    const {history}=setup({older:false});
    const markup=renderToStaticMarkup(await render());
    expect(history.or).not.toHaveBeenCalled();
    expect(markup).toContain("Message composer");
  });
});

it("renders compact source links and collapses duplicate source sections",async()=>{
 const {history}=setup({older:false});
 history.limit.mockResolvedValue({data:[{...message,content:appendSources("Answer [Source 1]\n\nSources retrieved:\n1. https://fake.example/article",[{title:"Example",url:"https://example.com/article",excerpt:"Evidence"}])}],error:null});
 const markup=renderToStaticMarkup(await render());
 expect(markup).toContain('href="https://example.com/article"');
 expect(markup).toContain("[1] example.com");
 expect(markup).not.toContain("Sources retrieved:");
 expect(markup).not.toContain("fake.example");
 expect(markup).toContain("Retrieved sources");
});

it("links inline source numbers only when the matching source exists",async()=>{const {history}=setup({older:false});history.limit.mockResolvedValue({data:[{...message,content:appendSources("Report [Source 1] and [Source 9]",[{title:"Example",url:"https://example.com/article",excerpt:"Evidence"}])}],error:null});const markup=renderToStaticMarkup(await render());expect(markup).toContain('aria-label="Source 1: example.com"');expect(markup).toContain("[Source 9]")});

 it("retains an unanswered-message status after a page reload", async () => { const {history}=setup({older:false}); history.limit.mockResolvedValue({data:[{...message,role:"user",content:"Unanswered QA prompt"}],error:null}); const markup=renderToStaticMarkup(await render()); expect(markup).toContain("No assistant response saved yet"); expect(markup).toContain("Unanswered QA prompt"); });

it("labels legacy source footers without granting them retrieved-source styling",async()=>{
 const {history}=setup({older:false});
 history.limit.mockResolvedValue({data:[{...message,content:"Answer [Source 1]\n\nSources retrieved:\n1. https://example.com/article"}],error:null});
 const markup=renderToStaticMarkup(await render());
 expect(markup).toContain("Unverified links (source provenance unavailable)");
 expect(markup).toContain("[Source 1]");
 expect(markup).not.toContain('aria-label="Retrieved sources"');
 expect(markup).not.toContain('aria-label="Source 1: example.com"');
});
it("wraps inline mathematical content in a constrained scrolling element",async()=>{
 const {history}=setup({older:false});
 history.limit.mockResolvedValue({data:[{...message,content:"Equation: $\\text{"+ "W".repeat(100)+"}$"}],error:null});
 const markup=renderToStaticMarkup(await render());
 expect(markup).toContain('class="ni-math-inline"');
 expect(markup).toContain('class="katex"');
});
