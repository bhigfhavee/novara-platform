export type RegenerationMessage = {id:string;role:"user"|"assistant";content:string};
export function regenerationContext(history: RegenerationMessage[], target: string) {
  const index = history.findIndex(message=>message.id===target);
  if (index<0 || history[index].role!=="assistant") return null;
  // Only the most recent assistant turn may be regenerated; earlier variants stay intact.
  if (history.slice(index+1).some(message=>message.role==="user")) return null;
  let userIndex=index-1;
  while (userIndex>=0 && history[userIndex].role!=="user") userIndex--;
  if (userIndex<0) return null;
  return {user:history[userIndex],history:history.slice(0,userIndex)};
}

export function editingContext(history: RegenerationMessage[], target: string) {
 const index=history.findIndex(message=>message.id===target);
 if(index<0 || history[index].role!=="user") return null;
 return history.slice(0,index);
}
