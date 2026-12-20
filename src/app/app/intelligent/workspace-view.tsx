import { createIntelligentConversation } from "./actions";
type Props={conversations:{id:string;title:string;updated_at:string}[];storageReady:boolean;error?:string};
export function IntelligentWorkspace({storageReady,error}:Props){
 return <section className="ni-welcome"><div><h1>How can I help you today?</h1><p>Think, write, learn and solve problems with NOVARA Intelligent.</p>{error&&<p role="alert">Unable to create a chat. Please try again.</p>}</div><form action={createIntelligentConversation}><button className="primary-button" disabled={!storageReady} type="submit">Start a new chat</button></form></section>;
}
